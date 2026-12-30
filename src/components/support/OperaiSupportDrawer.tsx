import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Headset, History as HistoryIcon, Loader2, MessagesSquare, Plus, Send, Sparkles, ThumbsDown, ThumbsUp, UserRound, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { openPopup } from '@/components/roleta/OneWinLoginModal';
import { SUPPORT_ACTION_LABELS, redactSecrets, type SupportActionId } from '../../../supabase/functions/_shared/operaiKnowledge';

export type SupportContext = {
  page: string; mode: 'demo' | 'real'; connected: boolean | null; system_on: boolean | null;
  bot_state?: string; strategies?: number; active_strategies?: number; visible_error?: string | null;
};
export type SupportNavigation = Partial<Record<Exclude<SupportActionId, 'create_account' | 'talk_human'>, () => void>>;

type Ticket = { id: string; status: string; handled_by: string; topic: string | null; created_at: string; last_message_at: string; unread_user: number; assigned_agent_name: string | null };
type Msg = { id: string; sender: string; content: string; created_at: string; metadata: Record<string, any> };

const SHORTCUTS: [string, string][] = [
  ['Criar minha conta', 'Como crio minha conta?'], ['Conectar conta', 'Como conecto minha conta?'], ['Demo e Real', 'Qual a diferença entre Demo e Real?'],
  ['Criar estratégia', 'Como crio uma estratégia?'], ['Gestão', 'Como usar a gestão global?'], ['Histórico', 'Onde vejo meu histórico?'],
  ['Problemas de conexão', 'Minha conta não conecta.'],
];
const STATUS: Record<string, string> = { assistant: 'Assistente IA', new: 'Aguardando atendente', waiting: 'Aguardando atendente', in_progress: 'Atendimento humano', waiting_user: 'Atendimento humano', resolved: 'Finalizado', closed: 'Finalizado', open: 'Aguardando atendente', answered: 'Atendimento humano' };
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const LAST_KEY = 'operai-support-ticket';

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('operai-support', { body });
  if (error) throw error;
  return data as any;
}

export function OperaiSupportDrawer({ userId, context, nav, liftForBottomNav }: { userId: string; context: SupportContext; nav: SupportNavigation; liftForBottomNav?: boolean }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'chat' | 'list'>('chat');
  const [ticketId, setTicketId] = useState<string | null>(() => localStorage.getItem(LAST_KEY));
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  // Botão flutuante pode ser ocultado (atrapalha prints/vídeos de transmissão).
  // Fica acessível pelo item "Suporte" no menu "Mais", via evento global.
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem('operai_support_hidden') === '1'; } catch { return false; } });
  useEffect(() => {
    const openFromMenu = () => { setOpen(true); setView('chat'); };
    window.addEventListener('operai:open-support', openFromMenu);
    return () => window.removeEventListener('operai:open-support', openFromMenu);
  }, []);
  const endRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef(context); ctxRef.current = context;
  const fullCtx = () => ({ ...ctxRef.current, route: window.location.pathname, app_version: 'operai-2026' });

  const loadTickets = useCallback(async () => {
    const { data } = await supabase.from('support_tickets').select('id,status,handled_by,topic,created_at,last_message_at,unread_user,assigned_agent_name').eq('user_id', userId).order('last_message_at', { ascending: false }).limit(50);
    const list = (data ?? []) as Ticket[];
    setTickets(list);
    setUnread(list.reduce((n, t) => n + (t.unread_user > 0 ? 1 : 0), 0));
    return list;
  }, [userId]);

  useEffect(() => {
    void loadTickets();
    const ch = supabase.channel(`support-user-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets', filter: `user_id=eq.${userId}` }, () => void loadTickets())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, loadTickets]);

  useEffect(() => { setTicket(tickets.find((t) => t.id === ticketId) ?? null); }, [tickets, ticketId]);

  useEffect(() => {
    if (!ticketId) { setMessages([]); return; }
    localStorage.setItem(LAST_KEY, ticketId);
    let alive = true;
    void supabase.from('support_messages').select('id,sender,content,created_at,metadata').eq('ticket_id', ticketId).order('created_at').then(({ data }) => { if (alive) setMessages((data ?? []) as Msg[]); });
    const ch = supabase.channel(`support-msgs-${ticketId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${ticketId}` }, (p) => {
        const m = p.new as Msg;
        setMessages((prev) => prev.some((x) => x.id === m.id) ? prev.map((x) => x.id === m.id ? m : x) : [...prev, m]);
      }).subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [ticketId]);

  useEffect(() => { if (open && ticket && ticket.unread_user > 0) void call({ action: 'read', ticketId: ticket.id }).catch(() => {}); }, [open, ticket, messages.length]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, busy, open]);

  const ensureTicket = async () => {
    if (ticketId && ticket && !['closed'].includes(ticket.status)) return ticketId;
    const r = await call({ action: 'new_conversation', context: fullCtx() });
    setTicketId(r.ticketId); void loadTickets();
    return r.ticketId as string;
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setBusy(true); setDraft('');
    try {
      const id = await ensureTicket();
      const preview = redactSecrets(text).text;
      setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, sender: 'user', content: preview, created_at: new Date().toISOString(), metadata: {} }]);
      await call({ action: 'send', ticketId: id, text, context: fullCtx() });
      const { data } = await supabase.from('support_messages').select('id,sender,content,created_at,metadata').eq('ticket_id', id).order('created_at');
      setMessages((data ?? []) as Msg[]);
      void loadTickets();
    } catch {
      setMessages((prev) => [...prev, { id: `err-${Date.now()}`, sender: 'system', content: 'Não foi possível enviar agora. Tente novamente.', created_at: new Date().toISOString(), metadata: { kind: 'error' } }]);
    } finally { setBusy(false); }
  };

  const escalate = async () => {
    if (busy) return;
    setBusy(true);
    try { const id = await ensureTicket(); await call({ action: 'escalate', ticketId: id, context: fullCtx() }); void loadTickets(); }
    finally { setBusy(false); }
  };

  const runAction = (a: SupportActionId) => {
    if (a === 'create_account') return openPopup();
    if (a === 'talk_human') return void escalate();
    const fn = nav[a];
    if (fn) { fn(); if (window.innerWidth < 640) setOpen(false); }
  };

  const human = ticket?.handled_by === 'human' && !['resolved', 'closed'].includes(ticket.status);
  const statusLabel = ticket ? STATUS[ticket.status] ?? 'Assistente IA' : 'Suporte e orientação';
  const empty = messages.length === 0;

  const bubble = (m: Msg, i: number) => {
    if (m.sender === 'system') return <div key={m.id} className="flex flex-col items-center gap-2 py-1">
      <p className={cn('rounded-full bg-surface-muted/60 px-3 py-1 text-center text-xs text-muted-foreground', m.metadata?.kind === 'error' && 'text-destructive')}>{m.content}</p>
      {m.metadata?.kind === 'resolved' && i === messages.length - 1 && ticket?.status === 'resolved' && <div className="flex items-center gap-2 text-xs"><span className="text-muted-foreground">Seu problema foi resolvido?</span>
        <Button size="sm" variant="outline" className="h-7" onClick={() => void call({ action: 'resolution', ticketId, solved: true }).then(loadTickets)}>Sim</Button>
        <Button size="sm" variant="outline" className="h-7" onClick={() => void call({ action: 'resolution', ticketId, solved: false, context: fullCtx() }).then(loadTickets)}>Não</Button></div>}
    </div>;
    const mine = m.sender === 'user';
    const actions = (m.metadata?.actions ?? []) as SupportActionId[];
    const visible = actions.filter((a) => a === 'create_account' || a === 'talk_human' || nav[a as keyof SupportNavigation]);
    return <div key={m.id} className={cn('flex flex-col gap-1.5', mine ? 'items-end' : 'items-start')}>
      {!mine && <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">{m.sender === 'admin' ? <><UserRound className="h-3 w-3" />{m.metadata?.agent_name || ticket?.assigned_agent_name || 'Equipe OperAI'}</> : <><Sparkles className="h-3 w-3 text-primary" />Assistente OperAI</>}</span>}
      <div className={cn('max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed', mine ? 'rounded-br-md bg-primary/15 text-foreground' : 'rounded-bl-md bg-card')}>{m.content}</div>
      {visible.length > 0 && <div className="flex max-w-[88%] flex-wrap gap-2">{visible.map((a) => <Button key={a} size="sm" variant={a === 'create_account' ? 'default' : 'outline'} className="h-8" onClick={() => runAction(a)}>{SUPPORT_ACTION_LABELS[a]}{a === 'create_account' && <ExternalLink className="h-3.5 w-3.5" />}</Button>)}</div>}
      {m.sender === 'bot' && m.metadata?.feedback && (m.metadata.helpful == null ? <div className="flex items-center gap-1 text-[11px] text-muted-foreground">Isso resolveu sua dúvida?
        <button type="button" aria-label="Sim" className="rounded p-1 hover:bg-surface-muted" onClick={() => void call({ action: 'feedback', ticketId, messageId: m.id, helpful: true })}><ThumbsUp className="h-3.5 w-3.5" /></button>
        <button type="button" aria-label="Não" className="rounded p-1 hover:bg-surface-muted" onClick={() => void call({ action: 'feedback', ticketId, messageId: m.id, helpful: false })}><ThumbsDown className="h-3.5 w-3.5" /></button></div>
        : m.metadata.helpful === false && i === messages.length - 1 ? <div className="flex gap-2"><Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { const q = [...messages].reverse().find((x) => x.sender === 'user'); if (q) void send(`${q.content} (explique de outra forma)`); }}>Tentar outra resposta</Button><Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => void escalate()}>Falar com atendente</Button></div> : null)}
    </div>;
  };

  return <>
    {!dismissed && <div className="fixed right-4 z-40" style={liftForBottomNav ? { bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' } : { bottom: '1rem' }}>
      <button type="button" onClick={() => { setOpen(true); setView('chat'); }} aria-label="Ajuda"
        className="relative flex h-12 items-center gap-2 rounded-full border border-border/60 bg-card px-4 text-sm font-medium text-foreground shadow-lg transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Headset className="h-5 w-5 text-primary" /><span className="hidden sm:inline">Ajuda</span>
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{unread}</span>}
      </button>
      <button type="button" aria-label="Ocultar ajuda" onClick={() => { setDismissed(true); try { localStorage.setItem('operai_support_hidden', '1'); } catch { /* ignore */ } }}
        className="absolute -left-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-border/60 bg-card text-muted-foreground shadow transition-colors hover:text-foreground">
        <X className="h-3 w-3" />
      </button>
    </div>}
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetContent side="right" onInteractOutside={(e) => e.preventDefault()} className="roleta-theme flex w-full flex-col gap-0 border-l border-border/40 bg-background p-0 text-foreground sm:max-w-[420px] [&>button:last-child]:hidden">
        <header className="flex items-center gap-3 border-b border-surface-line px-4 py-3">
          {view === 'list' && <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setView('chat')} aria-label="Voltar"><ArrowLeft /></Button>}
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10"><MessagesSquare className="h-[18px] w-[18px] text-primary" /></span>
          <div className="min-w-0 flex-1"><SheetTitle className="text-sm font-semibold">Assistente OperAI</SheetTitle>
            <SheetDescription className="flex items-center gap-1.5 text-xs"><span className={cn('h-1.5 w-1.5 rounded-full', human ? (ticket?.status === 'new' ? 'bg-warning' : 'bg-success') : 'bg-primary')} />{view === 'list' ? 'Minhas conversas' : statusLabel}</SheetDescription></div>
          {view === 'chat' && <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { void loadTickets(); setView('list'); }} aria-label="Minhas conversas"><HistoryIcon /></Button>}
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setOpen(false)} aria-label="Fechar"><X /></Button>
        </header>

        {view === 'list' ? <div className="flex-1 space-y-2 overflow-y-auto p-4">
          <Button variant="outline" className="w-full" onClick={() => { setTicketId(null); localStorage.removeItem(LAST_KEY); setMessages([]); setView('chat'); }}><Plus />Nova conversa</Button>
          {tickets.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma conversa ainda.</p>}
          {tickets.map((t) => <button key={t.id} type="button" onClick={() => { setTicketId(t.id); setView('chat'); }} className={cn('w-full rounded-xl bg-card p-3 text-left transition-colors hover:bg-surface-muted/60', t.id === ticketId && 'ring-1 ring-primary/50')}>
            <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{t.topic || 'Conversa de suporte'}</span>{t.unread_user > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">{fmt(t.created_at)} · {STATUS[t.status] ?? t.status}</p>
          </button>)}
        </div> : <>
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {empty && <div className="space-y-5 pt-4">
              <div><h2 className="text-lg font-semibold">Como podemos ajudar?</h2><p className="mt-1 text-sm text-muted-foreground">Pergunte sobre o OperAI ou fale com nossa equipe.</p></div>
              <div className="rounded-2xl bg-card p-4 text-sm leading-relaxed text-muted-foreground">Olá! Sou o Assistente OperAI. Posso ajudar com configuração, conexão, estratégias, gestão e uso do sistema.</div>
              <div className="flex flex-wrap gap-2">{SHORTCUTS.map(([l, q]) => <button key={l} type="button" onClick={() => void send(q)} className="rounded-full border border-border/60 px-3 py-1.5 text-xs transition-colors hover:border-primary/60 hover:text-primary">{l}</button>)}
                <button type="button" onClick={() => void escalate()} className="rounded-full border border-border/60 px-3 py-1.5 text-xs transition-colors hover:border-primary/60 hover:text-primary">Falar com atendente</button></div>
            </div>}
            {messages.map(bubble)}
            {busy && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />{human ? 'Enviando...' : 'Assistente OperAI está respondendo...'}</div>}
            {ticket?.status === 'new' && <p className="text-center text-xs text-warning">Aguardando atendente... Você pode fechar o chat; avisaremos quando houver resposta.</p>}
            <div ref={endRef} />
          </div>
          <footer className="border-t border-surface-line p-3">
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(draft); } }}
                rows={1} maxLength={2000} placeholder="Digite sua dúvida..." className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-border/60 bg-card px-3 py-2.5 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <Button type="submit" size="icon" className="h-10 w-10 shrink-0" disabled={busy || !draft.trim()} aria-label="Enviar"><Send /></Button>
            </form>
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground"><span>Nunca envie senhas pelo suporte.</span>{!human && !empty && <button type="button" className="hover:text-primary" onClick={() => void escalate()}>Falar com atendente</button>}</div>
          </footer>
        </>}
      </SheetContent>
    </Sheet>
  </>;
}
