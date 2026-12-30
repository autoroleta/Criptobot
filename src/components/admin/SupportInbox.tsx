import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SupportComposer } from './SupportComposer';
import { SupportAttachmentList } from '@/components/support/SupportAttachmentList';
import { uploadSupportFiles, parseAttachments, type SupportAttachment } from '@/lib/supportAttachments';
import { edgeErrorMessage } from '@/lib/edgeError';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Send, MessageSquare, RefreshCw, Sparkles, UserRound, BookOpen, Plus, Trash2, MoreHorizontal, Info, ArrowLeft, Check, CheckCheck, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { SUPPORT_ACTION_IDS, SUPPORT_ACTION_LABELS } from '../../../supabase/functions/_shared/operaiKnowledge';

type Ticket = {
  id: string; user_id: string | null; name: string | null; email: string | null; phone: string | null; topic: string | null;
  status: string; handled_by: string; priority: string; last_message_at: string; created_at: string; escalated_at: string | null;
  first_response_at: string | null; resolved_at: string | null; unread_admin: number; assigned_agent_id: string | null; assigned_agent_name: string | null;
  context: Record<string, any>; channel: string; whatsapp_contact_id: string | null;
};
type MsgRow = { attachments: unknown; metadata: unknown; [k: string]: unknown };
const toMsgs = (rows: MsgRow[] | null): Msg[] => (rows ?? []).map(r => ({ ...(r as unknown as Msg), attachments: parseAttachments(r.attachments), metadata: r.metadata && typeof r.metadata === 'object' && !Array.isArray(r.metadata) ? r.metadata as Record<string, any> : {} }));
type Msg = { attachments?: SupportAttachment[]; id: string; sender: string; content: string; created_at: string; metadata: Record<string, any>; channel?: string; direction?: string; delivery_status?: string | null; delivery_error?: string | null };
type Contact = { id: string; phone_e164: string; opt_in_at: string | null; opt_out_at: string | null; last_inbound_at: string | null };
const CHANNEL_LABEL: Record<string, string> = { app: 'App', whatsapp: 'WhatsApp', telegram: 'Telegram' };
const DELIVERY: Record<string, string> = { pending: 'enviando', sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'falhou', received: 'recebida' };
const maskPhone = (p?: string | null) => (p ? `${p.slice(0, 4)}****${p.slice(-2)}` : '—');
const ChannelBadge = ({ c }: { c: string }) => <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${c === 'whatsapp' ? 'border-primary/40 text-primary' : 'border-border text-muted-foreground'}`}>{CHANNEL_LABEL[c] ?? c}</span>;
type Quick = { id: string; title: string; content: string };
type Agent = { user_id: string; display_name: string };
type Knowledge = { id: string; title: string; category: string; keywords: string; content: string; cta: string | null; active: boolean };

const STATUS: Record<string, string> = { assistant: 'Com o Assistente', new: 'Novo', waiting: 'Aguardando', in_progress: 'Em atendimento', waiting_user: 'Aguardando usuário', resolved: 'Resolvido', closed: 'Fechado', open: 'Novo', answered: 'Em atendimento' };
const FILTERS = ['queue', 'new', 'in_progress', 'waiting_user', 'resolved', 'closed', 'assistant', 'all'] as const;
const FILTER_LABEL: Record<string, string> = { queue: 'Fila', all: 'Todas', ...STATUS };
const CATEGORIES = ['Primeiros passos', 'Conta', 'Conexão', 'Demo e Real', 'Estratégias', 'Gestão', 'Operação', 'Histórico', 'Problemas técnicos'];
const SELECT = 'id,user_id,name,email,phone,topic,status,handled_by,priority,last_message_at,created_at,escalated_at,first_response_at,resolved_at,unread_admin,assigned_agent_id,assigned_agent_name,context,channel,whatsapp_contact_id';
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const since = (iso: string | null) => { if (!iso) return '—'; const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const yn = (v: unknown, a: string, b: string) => (v === true ? a : v === false ? b : '—');

export function SupportInbox() {
  const [tab, setTab] = useState<'inbox' | 'knowledge'>('inbox');
  return <div className="space-y-4">
    <div className="flex gap-1">{([['inbox', 'Atendimento'], ['knowledge', 'Base de conhecimento']] as const).map(([k, l]) => <Button key={k} size="sm" variant={tab === k ? 'default' : 'outline'} onClick={() => setTab(k)}>{l}</Button>)}</div>
    {tab === 'inbox' ? <Inbox /> : <KnowledgeManager />}
  </div>;
}

function Inbox() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('queue');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [progress, setProgress] = useState('');
  const [contextOpen, setContextOpen] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const sendLock = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const selectedRef = useRef<string | null>(null);
  const [sending, setSending] = useState(false);
  const [quick, setQuick] = useState<Quick[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [channel, setChannel] = useState<'all' | 'app' | 'whatsapp' | 'telegram'>('all');
  const [contact, setContact] = useState<Contact | null>(null);
  const [conn, setConn] = useState<{ state: string | null; created_at: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('ticket');
    if (id && /^[0-9a-f-]{36}$/i.test(id)) { setActiveId(id); selectedRef.current = id; }
  }, []);

  const loadTickets = useCallback(async () => {
    const { data, error } = await supabase.from('support_tickets').select(SELECT).order('last_message_at', { ascending: false }).limit(300);
    if (error) toast.error('Não foi possível carregar as conversas.');
    if (!error) setTickets((data as unknown as Ticket[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTickets();
    void supabase.from('support_quick_replies').select('id,title,content').order('sort_order').then(({ data }) => setQuick((data ?? []) as Quick[]));
    void supabase.from('support_agents').select('user_id,display_name').then(({ data }) => setAgents((data ?? []) as Agent[]));
    void supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user; if (!u) return;
      const { data: a } = await supabase.from('support_agents').select('display_name').eq('user_id', u.id).maybeSingle();
      let name = a?.display_name;
      if (!name) { name = (u.email ?? 'Equipe').split('@')[0]; await supabase.from('support_agents').upsert({ user_id: u.id, display_name: name }); }
      setMe({ id: u.id, name });
    });
    void supabase.from('whatsapp_connection_events').select('state,created_at').order('created_at', { ascending: false }).limit(1).maybeSingle().then(({ data }) => setConn(data ?? null));
    const ch = supabase.channel('admin-support').on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => void loadTickets()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadTickets]);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    selectedRef.current = activeId; nearBottom.current = true; setMessages([]); setMessagesLoading(true);
    let alive = true;
    void supabase.from('support_messages').select('id,sender,content,created_at,metadata,attachments,channel,direction,delivery_status,delivery_error').eq('ticket_id', activeId).order('created_at').then(({ data }) => { if (alive) { setMessages(toMsgs(data)); setMessagesLoading(false); } });
    const ch = supabase.channel(`admin-support-${activeId}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${activeId}` }, (p) => {
      const m = p.new as Msg; setMessages((prev) => prev.some((x) => x.id === m.id) ? prev : [...prev, m]);
    }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${activeId}` }, (p) => {
      const m = p.new as Msg; setMessages((prev) => prev.map((x) => x.id === m.id ? { ...x, ...m } : x));
    }).subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [activeId]);
  useEffect(() => { if (nearBottom.current && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages, messagesLoading]);

  const metrics = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const firsts = tickets.filter((t) => t.escalated_at && t.first_response_at).map((t) => new Date(t.first_response_at ?? '').getTime() - new Date(t.escalated_at ?? '').getTime()).filter((v) => v >= 0);
    return {
      today: tickets.filter((t) => new Date(t.created_at) >= today).length,
      waiting: tickets.filter((t) => ['new', 'waiting', 'open'].includes(t.status)).length,
      progress: tickets.filter((t) => ['in_progress', 'waiting_user', 'answered'].includes(t.status)).length,
      resolved: tickets.filter((t) => ['resolved', 'closed'].includes(t.status) && t.resolved_at && new Date(t.resolved_at) >= today).length,
      avg: firsts.length ? `${Math.round(firsts.reduce((a, b) => a + b, 0) / firsts.length / 60000)} min` : '—',
    };
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filter === 'queue' && !(t.handled_by === 'human' && !['resolved', 'closed'].includes(t.status))) return false;
      if (filter !== 'queue' && filter !== 'all' && t.status !== filter) return false;
      if (channel !== 'all' && (t.channel ?? 'app') !== channel) return false;
      return !q || [t.name, t.phone, t.email, t.topic].some((v) => v?.toLowerCase().includes(q));
    });
  }, [tickets, filter, search, channel]);

  const active = tickets.find((t) => t.id === activeId) ?? null;
  const contactId = active?.whatsapp_contact_id ?? null;
  const loadContact = useCallback(async () => {
    if (!contactId) { setContact(null); return; }
    const { data } = await supabase.from('whatsapp_contacts').select('id,phone_e164,opt_in_at,opt_out_at,last_inbound_at').eq('id', contactId).maybeSingle();
    setContact((data as Contact) ?? null);
  }, [contactId]);
  useEffect(() => { void loadContact(); }, [loadContact]);
  const setConsent = async (patch: Record<string, unknown>) => {
    if (!contact) return;
    const { error } = await supabase.from('whatsapp_contacts').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', contact.id);
    if (error) toast.error('Não foi possível atualizar.'); else void loadContact();
  };

  const open = async (t: Ticket) => {
    setActiveId(t.id);
    if (t.unread_admin > 0) await supabase.from('support_tickets').update({ unread_admin: 0 }).eq('id', t.id);
  };
  const update = async (patch: Record<string, unknown>, sys?: string, kind?: string) => {
    if (!active) return;
    const { error } = await supabase.from('support_tickets').update({ ...patch, last_message_at: new Date().toISOString() }).eq('id', active.id);
    if (error) return toast.error('Não foi possível atualizar.');
    if (sys) await supabase.from('support_messages').insert({ ticket_id: active.id, sender: 'system', content: sys, metadata: kind ? { kind } : {} });
    void loadTickets();
  };
  const assume = (agent = me) => agent && update({ assigned_agent_id: agent.id, assigned_agent_name: agent.name, handled_by: 'human', status: 'in_progress' }, `${agent.name} entrou no atendimento.`);

  const send = async (text: string, files: File[]): Promise<boolean> => {
    if (!active || !me || sendLock.current) return false;
    const ticket = active;
    sendLock.current = true; setSending(true);
    try {
      setProgress('Préparando anexos…');
      const folder = ticket.channel === 'whatsapp' ? `whatsapp/${ticket.id}` : ticket.user_id;
      if (files.length && !folder) throw new Error('Esta conversa não tem uma pasta de anexos disponível.');
      const uploaded = folder ? await uploadSupportFiles(files, folder, { maxBytes: ticket.channel === 'whatsapp' ? 10 * 1024 * 1024 : undefined, allowAudio: ticket.channel === 'whatsapp', onProgress: (n, total) => setProgress(`Anexos: ${n}/${total}`) }) : { attachments: [], errors: [] };
      if (uploaded.errors.length) throw new Error(uploaded.errors.join(' '));
      setProgress('Enviando…');
      if (ticket.channel === 'whatsapp') {
        const { data, error } = await supabase.functions.invoke('operai-support', { body: { action: 'agent_whatsapp_reply', ticketId: ticket.id, text, attachments: uploaded.attachments } });
        if (error) throw new Error(await edgeErrorMessage(error, 'Falha ao enviar pelo WhatsApp.'));
        if (!data?.ok) toast.error(data?.error || 'Envio não confirmado. Confira a conversa antes de reenviar.');
        if (!data?.recorded && !data?.ok) return false;
      } else {
        const { error } = await supabase.from('support_messages').insert({ ticket_id: ticket.id, sender: 'admin', content: text, attachments: uploaded.attachments as unknown as import('@/integrations/supabase/types').Json, metadata: { agent_name: ticket.assigned_agent_name || me.name, agent_id: me.id } });
        if (error) throw new Error('Não foi possível enviar a mensagem.');
        await supabase.from('support_tickets').update({ handled_by: 'human', status: ticket.status === 'waiting_user' ? 'waiting_user' : 'in_progress', unread_user: 1, unread_admin: 0, last_message_at: new Date().toISOString(), first_response_at: ticket.first_response_at ?? new Date().toISOString(), ...(ticket.assigned_agent_id ? {} : { assigned_agent_id: me.id, assigned_agent_name: me.name }) }).eq('id', ticket.id);
      }
      void loadTickets();
      const { data } = await supabase.from('support_messages').select('id,sender,content,created_at,metadata,attachments,channel,direction,delivery_status,delivery_error').eq('ticket_id', ticket.id).order('created_at');
      if (selectedRef.current === ticket.id) { nearBottom.current = true; setMessages(toMsgs(data)); }
      return true;
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Falha no envio.'); return false; }
    finally { sendLock.current = false; setSending(false); setProgress(''); }
  };

  const ctx = active?.context ?? {};
  const displayName = (t: Ticket) => t.name || t.email?.split('@')[0] || t.phone || 'Cliente';
  const avatar = (t: Ticket) => <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{displayName(t).split(/[\s@.]+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')}</span>;
  const section = (title: string, rows: [string, unknown][]) => <section className="border-b border-border/60 py-4 last:border-0"><h3 className="mb-3 text-xs font-semibold">{title}</h3><dl className="space-y-2">{rows.filter(([,v]) => v !== null && v !== undefined && v !== '' && v !== '—').map(([k,v]) => <div key={k} className="flex justify-between gap-3 text-xs"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words text-right">{String(v)}</dd></div>)}</dl></section>;
  const contextPanel = active && <div className="px-4">
    {section('Cliente', [['Nome', active.name], ['Telefone', active.phone], ['E-mail', active.email], ['Canal', CHANNEL_LABEL[active.channel ?? 'app']]])}
    {section('Atendimento', [['Status', STATUS[active.status]], ['Responsável', active.assigned_agent_name], ['Prioridade', active.priority === 'high' ? 'Alta' : 'Normal']])}
    {active.channel === 'whatsapp' && section('WhatsApp', [['Conexão', conn ? conn.state === 'open' ? 'Conectado' : 'Desconectado' : 'Não confirmada'], ['Opt-in', contact?.opt_in_at ? fmt(contact.opt_in_at) : 'Não registrado'], ['Opt-out', contact?.opt_out_at ? fmt(contact.opt_out_at) : 'Não registrado']])}
    {section('Contexto OPERAI', [['Modo', ctx.mode], ['Conexão', yn(ctx.connected, 'Conectada', 'Não conectada')], ['Sistema', yn(ctx.system_on, 'Ligado', 'Desligado')], ['Página', ctx.page_label || ctx.page], ['Estratégias', ctx.strategies], ['Erro visível', ctx.visible_error]])}
    <div className="space-y-2 py-4"><Button size="sm" variant="outline" className="w-full" onClick={() => void update({ priority: active.priority === 'high' ? 'normal' : 'high' })}>{active.priority === 'high' ? 'Prioridade normal' : 'Prioridade alta'}</Button>
    {active.channel === 'whatsapp' && contact && <>{!contact.opt_in_at && <Button size="sm" variant="ghost" className="w-full" onClick={() => void setConsent({ opt_in_at: new Date().toISOString(), opt_in_source: 'admin' })}>Marcar consentimento</Button>}{contact.opt_out_at && <Button size="sm" variant="ghost" className="h-auto w-full whitespace-normal" onClick={() => void setConsent({ opt_out_at: null, opt_out_reason: null })}>Remover opt-out (cliente pediu)</Button>}</>}</div>
  </div>;
  const dayLabel = (iso: string) => { const date = new Date(iso); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1); return date.toDateString() === today.toDateString() ? 'Hoje' : date.toDateString() === yesterday.toDateString() ? 'Ontem' : date.toLocaleDateString('pt-BR'); };
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{[['Conversas hoje', metrics.today], ['Na fila', metrics.waiting], ['Em atendimento', metrics.progress], ['Resolvidas hoje', metrics.resolved], ['1ª resposta', metrics.avg]].map(([l,v]) => <div key={String(l)} className="rounded-lg border border-border bg-card px-3 py-2"><p className="text-lg font-semibold tabular-nums">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></div>)}</div>
    <div className="grid h-[calc(100dvh-250px)] min-h-[480px] min-w-0 overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_280px]">
      <div className={`min-h-0 min-w-0 flex-col border-r border-border ${active ? 'hidden md:flex' : 'flex'}`}>
        <div className="space-y-3 border-b border-border p-3"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Conversas <span className="ml-1 text-xs text-muted-foreground">{filtered.length}</span></h2><Button aria-label="Atualizar conversas" title="Atualizar conversas" size="icon" variant="ghost" className="h-7 w-7" onClick={() => void loadTickets()}><RefreshCw className="h-3.5 w-3.5"/></Button></div><Input aria-label="Buscar conversas" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome, e-mail ou telefone" className="h-8 text-xs"/><div className="flex gap-2"><select aria-label="Status da fila" value={filter} onChange={e => setFilter(e.target.value as typeof filter)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs">{FILTERS.map(f => <option key={f} value={f}>{FILTER_LABEL[f]}</option>)}</select><select aria-label="Canal" value={channel} onChange={e => setChannel(e.target.value as typeof channel)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs">{['all','app','whatsapp','telegram'].map(c => <option key={c} value={c}>{c === 'all' ? 'Todos os canais' : CHANNEL_LABEL[c]}</option>)}</select></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">{loading ? Array.from({length: 6}, (_,i) => <div key={i} className="my-2 h-16 animate-pulse rounded-md bg-muted/60"/>) : !filtered.length ? <p className="px-3 py-12 text-center text-xs text-muted-foreground">Nenhuma conversa encontrada.</p> : filtered.map(t => <Button key={t.id} variant="ghost" onClick={() => void open(t)} className={`mb-1 h-auto w-full justify-start gap-3 rounded-lg border px-2.5 py-3 text-left ${activeId === t.id ? 'border-primary/40 bg-primary/10' : 'border-transparent'}`}>{avatar(t)}<div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{displayName(t)}</span><span className="shrink-0 text-[10px] font-normal text-muted-foreground">{new Date(t.last_message_at).toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'})}</span></div><p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{t.topic || 'Conversa de suporte'}</p><div className="mt-1.5 flex items-center gap-2"><ChannelBadge c={t.channel ?? 'app'}/>{t.priority === 'high' && <span className="text-[10px] text-destructive">Alta prioridade</span>}{t.unread_admin > 0 && <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{t.unread_admin}</span>}</div></div></Button>)}</div>
      </div>
      <div className={`min-h-0 min-w-0 flex-col ${active ? 'flex' : 'hidden md:flex'}`}>{!active ? <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground"><div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/50"><MessageSquare className="h-7 w-7"/></div><h3 className="text-sm font-semibold text-foreground">Sua central de atendimento</h3><p className="text-xs">Selecione uma conversa da fila.</p></div> : <>
        <header className="z-10 shrink-0 border-b border-border bg-card p-3"><div className="flex items-center gap-2"><Button aria-label="Voltar às conversas" title="Voltar às conversas" size="icon" variant="ghost" className="h-7 w-7 md:hidden" disabled={sending} onClick={() => { setActiveId(null); selectedRef.current = null; }}><ArrowLeft className="h-4 w-4"/></Button>{avatar(active)}<div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{displayName(active)}</h3><p className="truncate text-[11px] text-muted-foreground">{active.phone || active.email}</p></div><ChannelBadge c={active.channel ?? 'app'}/><Button title="Detalhes do cliente" aria-label="Detalhes do cliente" size="icon" variant="ghost" className="h-7 w-7 xl:hidden" onClick={() => setContextOpen(true)}><Info className="h-4 w-4"/></Button><Popover><PopoverTrigger asChild><Button aria-label="Mais ações" title="Mais ações" size="icon" variant="ghost" className="h-7 w-7"><MoreHorizontal className="h-4 w-4"/></Button></PopoverTrigger><PopoverContent align="end" className="w-56 p-1"><Button variant="ghost" className="w-full justify-start" onClick={() => void update({ status: 'closed', resolved_at: active.resolved_at ?? new Date().toISOString() }, 'Atendimento encerrado.')}>Fechar conversa</Button><Button variant="ghost" className="w-full justify-start" onClick={() => void update({ handled_by:'assistant', status:'assistant' }, 'A conversa voltou para o Assistente OperAI.')}>Devolver ao assistente</Button></PopoverContent></Popover></div>
        <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-auto text-[11px] text-muted-foreground">{STATUS[active.status]}{active.channel === 'whatsapp' && ` · ${conn?.state === 'open' ? 'WhatsApp conectado' : 'Conexão não confirmada'}`}</span><Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => void assume()}>Assumir</Button><select aria-label="Transferir atendimento" className="h-7 max-w-28 rounded-md border border-border bg-background px-1 text-xs" value="" onChange={e => { const a = agents.find(x => x.user_id === e.target.value); if (a) void assume({id:a.user_id,name:a.display_name}); }}><option value="">Transferir</option>{agents.map(a => <option key={a.user_id} value={a.user_id}>{a.display_name}</option>)}</select><select aria-label="Status do atendimento" className="h-7 max-w-32 rounded-md border border-border bg-background px-1 text-xs" value={active.status} onChange={e => void update({status:e.target.value, ...(e.target.value === 'resolved' ? {resolved_at:new Date().toISOString()} : {})}, e.target.value === 'resolved' ? 'Atendimento finalizado.' : undefined, e.target.value === 'resolved' ? 'resolved' : undefined)}>{Object.entries(STATUS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></div></header>
        <div ref={scrollRef} onScroll={() => { const el = scrollRef.current; if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background/30 px-4 py-4">
        {messagesLoading ? <div className="space-y-4">{[0,1,2].map(i => <div key={i} className={`h-16 w-2/3 animate-pulse rounded-lg bg-muted ${i === 1 ? 'ml-auto' : ''}`}/>)}</div> : messages.map((m,i) => <div key={m.id}>{(i === 0 || dayLabel(messages[i-1].created_at) !== dayLabel(m.created_at)) && <div className="my-5 flex items-center gap-3"><div className="h-px flex-1 bg-border/50"/><span className="text-[10px] text-muted-foreground">{dayLabel(m.created_at)}</span><div className="h-px flex-1 bg-border/50"/></div>}{m.sender === 'system' ? <p className="my-3 text-center text-[11px] text-muted-foreground">{m.content}</p> : <div className={`mb-3 flex ${m.sender === 'admin' || m.sender === 'bot' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[75%] min-w-0 rounded-lg px-3 py-2 text-sm ${m.sender === 'admin' ? 'bg-primary/15' : 'border border-border/60 bg-card'}`}>{m.sender === 'bot' && <p className="mb-1 text-[10px] text-muted-foreground">Assistente OperAI</p>}{m.sender === 'admin' && m.metadata?.agent_name && m.metadata.agent_name !== me?.name && <p className="mb-1 text-[10px] text-muted-foreground">{m.metadata.agent_name}</p>}<p className="whitespace-pre-wrap break-words">{m.content}</p><SupportAttachmentList attachments={parseAttachments(m.attachments)} compact/><div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-muted-foreground"><span>{new Date(m.created_at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>{m.channel === 'whatsapp' && m.direction === 'outbound' && <span title={m.delivery_error || DELIVERY[m.delivery_status ?? 'pending']} aria-label={DELIVERY[m.delivery_status ?? 'pending']}>{m.delivery_status === 'pending' ? <Loader2 className="h-3 w-3 animate-spin"/> : m.delivery_status === 'failed' ? <AlertCircle className="h-3 w-3 text-destructive"/> : ['delivered','read'].includes(m.delivery_status ?? '') ? <CheckCheck className={`h-3.5 w-3.5 ${m.delivery_status === 'read' ? 'text-primary' : ''}`}/> : <Check className="h-3 w-3"/>}</span>}</div></div></div>}</div>)}<div ref={endRef}/></div>
        <SupportComposer key={active.id} channel={active.channel ?? 'app'} busy={sending} progress={progress} quick={quick} onSend={send}/>
      </>}</div>
      <aside className="hidden min-h-0 overflow-y-auto border-l border-border xl:block">{contextPanel}</aside>
    </div><Sheet open={contextOpen} onOpenChange={setContextOpen}><SheetContent className="w-[min(360px,100vw)] p-0"><SheetTitle className="px-4 pt-5 text-sm">Detalhes do cliente</SheetTitle><SheetDescription className="sr-only">Informações e contexto do cliente</SheetDescription>{contextPanel}</SheetContent></Sheet>
  </div>;
}

function KnowledgeManager() {
  const [items, setItems] = useState<Knowledge[]>([]);
  const [edit, setEdit] = useState<Partial<Knowledge> | null>(null);
  const load = useCallback(async () => { const { data } = await supabase.from('support_knowledge').select('*').order('updated_at', { ascending: false }); setItems((data ?? []) as Knowledge[]); }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!edit?.title?.trim() || !edit.content?.trim()) return toast.error('Preencha título e resposta.');
    const row = { title: edit.title.trim(), category: edit.category || CATEGORIES[0], keywords: edit.keywords ?? '', content: edit.content.trim(), cta: edit.cta || null, active: edit.active ?? true, updated_at: new Date().toISOString() };
    const { error } = edit.id ? await supabase.from('support_knowledge').update(row).eq('id', edit.id) : await supabase.from('support_knowledge').insert(row);
    if (error) return toast.error('Não foi possível salvar.');
    toast.success('Conteúdo salvo.'); setEdit(null); void load();
  };
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
    <div className="space-y-2 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between"><p className="flex items-center gap-2 text-sm font-bold"><BookOpen className="h-4 w-4" />Conteúdo adicional ({items.length})</p><Button size="sm" onClick={() => setEdit({ category: CATEGORIES[0], active: true })}><Plus className="h-4 w-4" />Novo</Button></div>
      <p className="text-xs text-muted-foreground">O Tutorial já é a fonte principal do Assistente. Use esta base para dúvidas que não estão no Tutorial.</p>
      {items.map((k) => <button key={k.id} type="button" onClick={() => setEdit(k)} className="w-full rounded-lg border border-border px-3 py-2 text-left hover:bg-muted/50"><p className="text-sm font-medium">{k.title}</p><p className="text-[11px] text-muted-foreground">{k.category} · {k.active ? 'Ativo' : 'Inativo'}</p></button>)}
    </div>
    {edit && <div className="space-y-2 rounded-xl border border-border bg-card p-3">
      <Input placeholder="Título" value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
      <select className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      <Input placeholder="Perguntas / palavras-chave" value={edit.keywords ?? ''} onChange={(e) => setEdit({ ...edit, keywords: e.target.value })} />
      <Textarea placeholder="Resposta" rows={6} value={edit.content ?? ''} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
      <select className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={edit.cta ?? ''} onChange={(e) => setEdit({ ...edit, cta: e.target.value || null })}><option value="">Sem ação</option>{SUPPORT_ACTION_IDS.map((a) => <option key={a} value={a}>{SUPPORT_ACTION_LABELS[a]}</option>)}</select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active ?? true} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />Ativo</label>
      <div className="flex gap-2"><Button onClick={() => void save()}>Salvar</Button><Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
        {edit.id && <Button variant="ghost" className="ml-auto text-destructive" onClick={async () => { await supabase.from('support_knowledge').delete().eq('id', edit.id ?? ''); setEdit(null); void load(); }}><Trash2 className="h-4 w-4" /></Button>}</div>
    </div>}
  </div>;
}
