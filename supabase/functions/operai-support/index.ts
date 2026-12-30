// Assistente OperAI + atendimento humano. Todas as escritas do usuário passam aqui
// (senhas são removidas antes de gravar; o conteúdo das mensagens nunca é logado).
// Só orienta e navega: não altera estratégias, banca, gestão, conexão nem operações.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  OPERAI_KNOWLEDGE, SUPPORT_ACTION_IDS, redactSecrets, retrieve, type RetrievableDoc, type SupportActionId,
} from '../_shared/operaiKnowledge.ts';
import { sendText, sendMedia, hasWhatsapp, normalizePhone as toE164 } from '../_shared/evolution.ts';
import { normalizePhone, phoneVariants } from '../_shared/phone.ts';
import { validateAttachments, mediaType, WHATSAPP_MAX_BYTES } from '../_shared/supportMedia.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const cors = corsHeaders;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const MODEL = 'openai/gpt-6-astra';
const HUMAN_RE = /\b(atendente|humano|pessoa real|falar com (alguem|algu[eé]m|a equipe|suporte)|suporte humano)\b/i;
const PASSWORD_REPLY = 'Por segurança, não envie senhas pelo suporte. Use seus dados somente na tela oficial de Conexão. Removi esse conteúdo da conversa.';
const FALLBACK = 'Não encontrei uma orientação segura para esse caso. Posso encaminhar você para um atendente.';

const SYSTEM = `Você é o Assistente OperAI. Sua função é ajudar usuários a utilizar o OperAI.
Responda utilizando EXCLUSIVAMENTE as informações dos TRECHOS DA BASE e do CONTEXTO ATUAL fornecidos. Se a resposta não estiver lá, não invente: responda que precisa de ajuda humana e marque needs_human=true.
Explique de forma simples, curta (até 6 linhas) e profissional, em português do Brasil, sem emoji. Estrutura: resposta direta, passos numerados se necessário.
Nunca solicite senhas, tokens ou credenciais. Nunca repita uma senha.
Para criação de conta, oriente usar exclusivamente o link oficial disponibilizado pelo OperAI (ação create_account) e, quando necessário, e-mail e telefone novos. Não oriente pesquisar a casa em buscadores nem escreva endereços/links.
Não prometa ganhos, resultados ou assertividade. Não apresente resultado passado como garantia.
Use o contexto: se já sabe o modo, a conexão ou o status do sistema, não pergunte; use-o para personalizar. Em problemas técnicos, pergunte só o necessário (ex.: "Qual mensagem aparece?").
Prefira oferecer uma ação interna em vez de descrever cliques no menu. Ações permitidas: ${SUPPORT_ACTION_IDS.join(', ')}. Ofereça no máximo 2 ações, apenas as pertinentes.`;

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['answer', 'actions', 'needs_human'],
  properties: {
    answer: { type: 'string' },
    actions: { type: 'array', items: { type: 'string', enum: SUPPORT_ACTION_IDS } },
    needs_human: { type: 'boolean' },
  },
};

const PAGES: Record<string, string> = { overview: 'Operação', strategies: 'Estratégias', operations: 'Histórico', management: 'Gestão', create: 'Estratégias' };

function cleanContext(raw: any) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const bool = (v: unknown) => (typeof v === 'boolean' ? v : null);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const str = (v: unknown, n = 120) => (typeof v === 'string' ? redactSecrets(v.slice(0, n)).text : null);
  return {
    page: str(c.page, 30), page_label: PAGES[c.page] ?? str(c.page, 30), route: str(c.route, 80),
    mode: c.mode === 'real' ? 'real' : c.mode === 'demo' ? 'demo' : null,
    connected: bool(c.connected), system_on: bool(c.system_on), bot_state: str(c.bot_state, 40),
    strategies: num(c.strategies), active_strategies: num(c.active_strategies),
    visible_error: str(c.visible_error, 240), app_version: str(c.app_version, 20),
    captured_at: new Date().toISOString(),
  };
}

function contextText(c: ReturnType<typeof cleanContext>) {
  const yn = (v: boolean | null, a: string, b: string) => (v == null ? 'desconhecido' : v ? a : b);
  return [
    `Tela atual: ${c.page_label ?? 'desconhecida'}`,
    `Modo: ${c.mode === 'real' ? 'Real' : c.mode === 'demo' ? 'Demo' : 'desconhecido'}`,
    `Conta da casa: ${yn(c.connected, 'conectada', 'não conectada')}`,
    `Sistema: ${yn(c.system_on, 'ligado', 'desligado')}${c.bot_state ? ` (${c.bot_state})` : ''}`,
    c.strategies != null ? `Estratégias: ${c.strategies} (${c.active_strategies ?? 0} ativas)` : null,
    c.visible_error ? `Erro visível na tela: ${c.visible_error}` : null,
  ].filter(Boolean).join('\n');
}

async function askModel(apiKey: string, input: unknown[], signal: AbortSignal) {
  const res = await fetch('https://ai.gateway.lovable.dev/v1/responses', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', 'Lovable-API-Key': apiKey, 'X-Lovable-AIG-SDK': 'fetch' },
    body: JSON.stringify({
      model: MODEL, input, stream: true, store: false,
      reasoning: { effort: 'low', summary: 'auto' }, include: ['reasoning.encrypted_content'],
      text: { format: { type: 'json_schema', name: 'support_answer', strict: true, schema: SCHEMA } },
    }),
  });
  if (!res.ok || !res.body) return { status: res.status, data: null };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '', text = '', failed = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const ev = JSON.parse(line.slice(5).trim());
        if (ev.type === 'response.output_text.delta') text += ev.delta ?? '';
        if (ev.type === 'error' || ev.type === 'response.failed') failed = true;
      } catch { /* linha parcial */ }
    }
  }
  if (failed || !text) return { status: 502, data: null };
  try { return { status: 200, data: JSON.parse(text) as { answer: string; actions: string[]; needs_human: boolean } }; }
  catch { return { status: 502, data: null }; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const dbUrl = Deno.env.get('SUPABASE_URL');
    const dbKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!dbUrl || !dbKey) return json({ error: 'Service unavailable' }, 503);
    const db = createClient(dbUrl, dbKey, { auth: { persistSession: false } });
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await db.auth.getUser(jwt);
    const user = u?.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? '');
    const now = new Date().toISOString();

    const ownTicket = async (id: unknown) => {
      if (typeof id !== 'string') return null;
      const { data } = await db.from('support_tickets').select('*').eq('id', id).eq('user_id', user.id).maybeSingle();
      return data;
    };
    const addMsg = (ticket_id: string, sender: string, content: string, metadata: Record<string, unknown> = {}) =>
      db.from('support_messages').insert({ ticket_id, sender, content, metadata }).select('id').single();

    // Último recurso: o cliente pediu atendente. Abre/reaproveita a conversa de WhatsApp do cliente e envia
    // uma mensagem de atendimento, para a equipe responder direto pelo WhatsApp. Respeita opt-out; nunca lança.
    const handoffWhatsapp = async (webTicket: any): Promise<string | null> => {
      try {
        const { data: prof } = await db.from('autoroleta_profiles').select('name,phone,email').eq('user_id', user.id).maybeSingle();
        const e164 = toE164(prof?.phone ?? (typeof user.user_metadata?.phone === 'string' ? user.user_metadata.phone : ''));
        if (!e164) return null;
        const variants = [...new Set([e164, ...phoneVariants(normalizePhone(e164))])];
        let { data: contact } = await db.from('whatsapp_contacts').select('*').in('phone_e164', variants).order('created_at').limit(1).maybeSingle();
        if (contact?.opt_out_at) return null;
        if (!contact) {
          if ((await hasWhatsapp(e164)) !== true) return null;
          const ins = await db.from('whatsapp_contacts').insert({ phone_e164: e164, user_id: user.id, push_name: prof?.name ?? null }).select('*').single();
          contact = ins.data ?? (await db.from('whatsapp_contacts').select('*').in('phone_e164', variants).limit(1).maybeSingle()).data;
        }
        if (!contact) return null;
        let { data: wt } = await db.from('support_tickets').select('id').eq('whatsapp_contact_id', contact.id).not('status', 'in', '(resolved,closed)').order('last_message_at', { ascending: false }).limit(1).maybeSingle();
        if (!wt) {
          wt = (await db.from('support_tickets').insert({
            user_id: user.id, channel: 'whatsapp', whatsapp_contact_id: contact.id, phone: contact.phone_e164, email: prof?.email ?? user.email ?? null,
            name: prof?.name ?? contact.push_name ?? null, status: 'new', handled_by: 'human', topic: 'Transferido do chat', last_message_at: now, unread_admin: 1,
          }).select('id').single()).data;
        } else await db.from('support_tickets').update({ status: 'new', handled_by: 'human', last_message_at: now }).eq('id', wt.id);
        if (!wt) return null;
        // Resumo das últimas mensagens do chat para a equipe (nota interna, não é enviada ao cliente).
        const { data: hist } = await db.from('support_messages').select('sender,content').eq('ticket_id', webTicket.id).order('created_at', { ascending: false }).limit(8);
        const summary = (hist ?? []).reverse().filter((m) => m.content).map((m) => `${m.sender === 'user' ? 'Cliente' : 'Assistente'}: ${String(m.content).slice(0, 300)}`).join('\n');
        await addMsg(wt.id, 'system', `Cliente transferido do chat do site.\n${summary}`, { kind: 'handoff_note', web_ticket_id: webTicket.id });
        const first = (prof?.name ?? '').split(' ')[0];
        const text = `Olá${first ? `, ${first}` : ''}! Aqui é a equipe OperAI. Recebemos seu pedido de atendimento no chat do site e vamos continuar por aqui. Em instantes um atendente responde você.`;
        const { data: row } = await db.from('support_messages').insert({ ticket_id: wt.id, sender: 'admin', content: text, channel: 'whatsapp', direction: 'outbound', delivery_status: 'pending', status_updated_at: now, metadata: { agent_name: 'OperAI', kind: 'handoff' } }).select('id').single();
        const r = await sendText(contact.phone_e164, text);
        if (row) await db.from('support_messages').update(r.ok ? { delivery_status: 'sent', provider_message_id: r.id, status_updated_at: new Date().toISOString() } : { delivery_status: 'failed', delivery_error: r.error, status_updated_at: new Date().toISOString() }).eq('id', row.id);
        if (!r.ok) return null;
        await db.from('support_tickets').update({ topic: 'Transferido para WhatsApp' }).eq('id', webTicket.id);
        return contact.phone_e164;
      } catch (e) { console.error('whatsapp handoff failed', e instanceof Error ? e.message : 'unknown'); return null; }
    };

    const escalate = async (ticket: any, ctx: unknown, reason: string) => {
      const context = ctx ? cleanContext(ctx) : ticket.context;
      await db.from('support_tickets').update({
        handled_by: 'human', status: 'new', escalated_at: now, context, last_message_at: now,
        unread_admin: (ticket.unread_admin ?? 0) + 1, resolved_at: null,
      }).eq('id', ticket.id);
      const phone = await handoffWhatsapp(ticket);
      const masked = phone ? `+${phone.slice(0, 2)} (${phone.slice(2, 4)}) •••••-${phone.slice(-4)}` : '';
      await addMsg(ticket.id, 'system', phone
        ? `Transferimos seu atendimento para o WhatsApp ${masked}. Um atendente vai falar com você por lá em instantes.`
        : 'Vou encaminhar sua conversa para nossa equipe. Aguardando atendente...', { kind: 'escalated', reason, whatsapp: !!phone });
    };

    if (action === 'new_conversation') {
      const { data, error } = await db.from('support_tickets').insert({
        user_id: user.id, email: user.email ?? null, status: 'assistant', handled_by: 'assistant', context: cleanContext(body?.context),
      }).select('id').single();
      if (error) return json({ error: 'Não foi possível iniciar a conversa.' }, 500);
      return json({ ticketId: data.id });
    }

    if (action === 'sync_whatsapp_support_opt_in') {
      // Aplica, uma única vez, o aceite explícito do checkbox de cadastro (guardado nos metadados do login).
      // Vale só para suporte/atendimento/avisos da conta; não é consentimento promocional e não envia mensagem.
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      if (meta.whatsapp_support_opt_in !== true) return json({ status: 'not_requested' });
      if (typeof meta.whatsapp_support_opt_in_synced_at === 'string') return json({ status: 'already_synced' });
      const acceptedAt = typeof meta.whatsapp_support_opt_in_at === 'string' && !Number.isNaN(Date.parse(meta.whatsapp_support_opt_in_at)) ? meta.whatsapp_support_opt_in_at : now;
      const source = 'signup_support_checkbox';
      const { data: profile } = await db.from('autoroleta_profiles').select('user_id,name,phone').eq('user_id', user.id).maybeSingle();
      if (!profile) return json({ status: 'pending_profile' });
      const { error: profileError } = await db.from('autoroleta_profiles').update({ whatsapp_support_opt_in_at: acceptedAt, whatsapp_support_opt_in_source: source, whatsapp_support_opt_out_at: null }).eq('user_id', user.id);
      if (profileError) return json({ error: 'Não foi possível salvar a preferência.' }, 500);
      const e164 = toE164(profile.phone ?? (typeof meta.phone === 'string' ? meta.phone : ''));
      if (e164) {
        const local = normalizePhone(e164);
        const variants = [...new Set([e164, ...phoneVariants(local)])];
        const { data: existing } = await db.from('whatsapp_contacts').select('id,user_id,push_name').in('phone_e164', variants).order('created_at').limit(1).maybeSingle();
        const patch = { opt_in_at: acceptedAt, opt_in_source: source, opt_out_at: null, opt_out_reason: null, updated_at: now };
        if (existing) {
          await db.from('whatsapp_contacts').update({ ...patch, ...(existing.user_id ? {} : { user_id: user.id }), ...(existing.push_name ? {} : { push_name: profile.name ?? null }) }).eq('id', existing.id);
        } else {
          const ins = await db.from('whatsapp_contacts').insert({ phone_e164: e164, user_id: user.id, push_name: profile.name ?? null, ...patch });
          if (ins.error) { // corrida com outro registro: atualiza o que já existe
            await db.from('whatsapp_contacts').update(patch).in('phone_e164', variants);
          }
        }
      }
      await db.auth.admin.updateUserById(user.id, { user_metadata: { ...meta, whatsapp_support_opt_in_synced_at: now } });
      return json({ status: 'synced' });
    }

    if (action === 'agent_open_whatsapp') {
      const { data: isAdmin } = await db.rpc('has_role', { _user_id: user.id, _role: 'admin' });
      if (!isAdmin) return json({ error: 'forbidden' }, 403);
      const phone = normalizePhone(typeof body?.phone === 'string' ? body.phone : '');
      if (phone.length < 10) return json({ error: 'Telefone inválido para WhatsApp.' }, 400);
      const exists = await hasWhatsapp(phone);
      if (exists === false) return json({ error: 'Este número não tem WhatsApp.' }, 422);
      if (exists === null) return json({ error: 'Não foi possível verificar se o número tem WhatsApp. Tente novamente em instantes.' }, 503);
      const clientId = typeof body?.userId === 'string' && /^[0-9a-f-]{36}$/i.test(body.userId) ? body.userId : null;
      // Mesmo contato pode estar salvo com/sem 55 e com/sem o nono dígito (formato do WhatsApp).
      const variants = phoneVariants(phone);
      const findContact = async () => (await db.from('whatsapp_contacts').select('*').in('phone_e164', variants).order('created_at').limit(1).maybeSingle()).data;
      let contact = await findContact();
      if (!contact) {
        // Conversa iniciada pela equipe: não conta como opt-in para follow-ups.
        const prof = clientId ? (await db.from('autoroleta_profiles').select('name').eq('user_id', clientId).maybeSingle()).data : null;
        const ins = await db.from('whatsapp_contacts').insert({ phone_e164: `55${phone}`, user_id: clientId, push_name: prof?.name ?? null }).select('*').single();
        contact = ins.data ?? await findContact();
      }
      if (!contact) return json({ error: 'Não foi possível abrir o contato.' }, 500);
      const findOpen = () => db.from('support_tickets').select('id').eq('whatsapp_contact_id', contact!.id).not('status', 'in', '(resolved,closed)').order('last_message_at', { ascending: false }).limit(1).maybeSingle();
      let { data: ticket } = await findOpen();
      if (!ticket) {
        const ownerId = contact.user_id ?? clientId;
        const email = ownerId ? (await db.from('autoroleta_profiles').select('email').eq('user_id', ownerId).maybeSingle()).data?.email ?? null : null;
        const ins = await db.from('support_tickets').insert({
          user_id: ownerId, channel: 'whatsapp', whatsapp_contact_id: contact.id, phone: contact.phone_e164, email, name: contact.push_name ?? null,
          status: 'in_progress', handled_by: 'human', topic: 'WhatsApp', last_message_at: now,
        }).select('id').single();
        ticket = ins.data ?? (await findOpen()).data;
      }
      if (!ticket) return json({ error: 'Não foi possível abrir a conversa.' }, 500);
      return json({ ticketId: ticket.id });
    }

    if (action === 'agent_whatsapp_reply') {
      const { data: isAdmin } = await db.rpc('has_role', { _user_id: user.id, _role: 'admin' });
      if (!isAdmin) return json({ error: 'forbidden' }, 403);
      if (typeof body?.ticketId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.ticketId)) return json({ error: 'Conversa inválida.' }, 400);
      if (body.text !== undefined && (typeof body.text !== 'string' || body.text.length > 4000)) return json({ error: 'Texto inválido ou acima de 4000 caracteres.' }, 400);
      const replyText = redactSecrets(typeof body.text === 'string' ? body.text.trim() : '').text;
      const { data: t } = await db.from('support_tickets').select('*').eq('id', body?.ticketId).eq('channel', 'whatsapp').maybeSingle();
      if (!t?.phone) return json({ error: 'Conversa de WhatsApp não encontrada.' }, 404);
      let attachments;
      try { attachments = validateAttachments(body.attachments, `whatsapp/${t.id}`); }
      catch (e) { return json({ error: e instanceof Error ? e.message : 'Anexos inválidos.' }, 400); }
      if (!replyText && !attachments.length) return json({ error: 'Mensagem vazia.' }, 400);
      // Check actual stored metadata, not the size/MIME asserted by the browser.
      for (const a of attachments) {
        const folder = a.path.slice(0, a.path.lastIndexOf('/'));
        const name = a.path.slice(a.path.lastIndexOf('/') + 1);
        const { data: stored, error } = await db.storage.from('support-uploads').list(folder, { search: name, limit: 100 });
        const object = stored?.find(o => o.name === name);
        const size = Number(object?.metadata?.size);
        const mime = String(object?.metadata?.mimetype ?? '');
        if (error || !object || !Number.isInteger(size) || size <= 0 || size > WHATSAPP_MAX_BYTES || size !== a.size || mime !== a.type || !mediaType(mime)) return json({ error: 'Arquivo ausente ou metadados do anexo inválidos.' }, 400);
      }
      const { data: agent } = await db.from('support_agents').select('display_name').eq('user_id', user.id).maybeSingle();
      const agentName = agent?.display_name || 'Equipe';
      const group = crypto.randomUUID();
      // Each provider request has its own durable row/status; never retry a partial batch automatically.
      const captionIndex = replyText ? attachments.findIndex(a => ['image', 'video'].includes(mediaType(a.type) ?? '')) : -1;
      const jobs = [
        ...(replyText && captionIndex < 0 ? [{ content: replyText, attachment: null }] : []),
        ...attachments.map((a, i) => ({ content: i === captionIndex ? replyText : '', attachment: a })),
      ];
      const rows = jobs.map((job, i) => ({
        ticket_id: t.id, sender: 'admin', content: job.content, attachments: job.attachment ? [job.attachment] : [],
        channel: 'whatsapp', direction: 'outbound', delivery_status: 'pending', status_updated_at: now,
        metadata: { agent_name: agentName, agent_id: user.id, send_group: group, send_index: i },
      }));
      const { data: saved, error: saveError } = await db.from('support_messages').insert(rows).select('id,metadata');
      if (saveError || !saved || saved.length !== rows.length) return json({ error: 'Não foi possível registrar a mensagem. Nada foi enviado.' }, 500);
      const results = [];
      for (let i = 0; i < jobs.length; i++) {
        const job = jobs[i];
        const row = saved.find(m => m.metadata?.send_index === i);
        if (!row) continue;
        let r;
        if (job.attachment) {
          const a = job.attachment;
          const { data: signed, error } = await db.storage.from('support-uploads').createSignedUrl(a.path, 600);
          const type = mediaType(a.type);
          r = error || !signed?.signedUrl || !type ? { ok: false as const, error: 'Não foi possível preparar o anexo.' }
            : await sendMedia(t.phone, signed.signedUrl, type, job.content || undefined, type === 'document' ? a.name : undefined);
        } else r = await sendText(t.phone, job.content);
        const { error: statusError } = await db.from('support_messages').update(r.ok
          ? { delivery_status: 'sent', provider_message_id: r.id, status_updated_at: new Date().toISOString() }
          : { delivery_status: 'failed', delivery_error: r.error, status_updated_at: new Date().toISOString() }).eq('id', row.id).eq('delivery_status', 'pending');
        results.push({ id: row.id, ok: r.ok && !statusError, ...(statusError ? { error: 'Envio realizado; registro de status pendente. Não reenvie.' } : !r.ok ? { error: r.error } : {}) });
      }
      await db.from('support_tickets').update({
        handled_by: 'human', status: t.status === 'waiting_user' ? 'waiting_user' : 'in_progress', unread_admin: 0, last_message_at: now,
        first_response_at: t.first_response_at ?? now,
        ...(t.assigned_agent_id ? {} : { assigned_agent_id: user.id, assigned_agent_name: agentName }),
      }).eq('id', t.id);
      const sent = results.filter(r => r.ok).length;
      return json({ ok: sent === jobs.length, partial: sent > 0 && sent < jobs.length, recorded: true, sent, total: jobs.length, results,
        ...(sent < jobs.length ? { error: sent ? 'Envio parcial. Confira os anexos com falha antes de reenviar.' : 'Envio não confirmado. Confira os registros antes de reenviar.' } : {}) });
    }

    const ticket = await ownTicket(body?.ticketId);
    if (!ticket) return json({ error: 'Conversa não encontrada.' }, 404);

    if (action === 'read') {
      await db.from('support_tickets').update({ unread_user: 0 }).eq('id', ticket.id);
      return json({ ok: true });
    }
    if (action === 'escalate') {
      if (ticket.handled_by !== 'human' || ['resolved', 'closed'].includes(ticket.status)) await escalate(ticket, body?.context, 'user_request');
      return json({ ok: true });
    }
    if (action === 'feedback') {
      const { data: m } = await db.from('support_messages').select('id, metadata').eq('id', body?.messageId).eq('ticket_id', ticket.id).eq('sender', 'bot').maybeSingle();
      if (m) await db.from('support_messages').update({ metadata: { ...(m.metadata as object), helpful: !!body?.helpful } }).eq('id', m.id);
      return json({ ok: true });
    }
    if (action === 'resolution') {
      if (body?.solved) await db.from('support_tickets').update({ status: 'closed' }).eq('id', ticket.id);
      else await escalate(ticket, body?.context, 'not_solved');
      return json({ ok: true });
    }
    if (action !== 'send') return json({ error: 'Ação inválida.' }, 400);

    const raw = typeof body?.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    if (!raw) return json({ error: 'Mensagem vazia.' }, 400);
    const { text, redacted } = redactSecrets(raw);
    const ctx = cleanContext(body?.context);
    await addMsg(ticket.id, 'user', text, redacted ? { redacted: true } : {});

    if (ticket.handled_by === 'human' && !['resolved', 'closed'].includes(ticket.status)) {
      await db.from('support_tickets').update({
        last_message_at: now, unread_admin: (ticket.unread_admin ?? 0) + 1, context: ctx,
        status: ticket.status === 'waiting_user' ? 'in_progress' : ticket.status,
      }).eq('id', ticket.id);
      if (redacted) await addMsg(ticket.id, 'system', PASSWORD_REPLY, { kind: 'security' });
      return json({ ok: true, human: true });
    }

    // Conversa encerrada volta para o Assistente.
    const base = { last_message_at: now, context: ctx, status: 'assistant', handled_by: 'assistant', resolved_at: null };
    if (redacted) {
      await db.from('support_tickets').update(base).eq('id', ticket.id);
      await addMsg(ticket.id, 'bot', PASSWORD_REPLY, { actions: ['open_connection'], kind: 'security' });
      return json({ ok: true });
    }
    if (HUMAN_RE.test(text)) {
      await db.from('support_tickets').update(base).eq('id', ticket.id);
      await escalate({ ...ticket, ...base }, body?.context, 'user_request');
      return json({ ok: true, escalated: true });
    }

    const { data: extra } = await db.from('support_knowledge').select('id, title, keywords, content, cta').eq('active', true).limit(200);
    const docs: RetrievableDoc[] = [
      ...OPERAI_KNOWLEDGE,
      ...(extra ?? []).map((k: any) => ({ id: `kb:${k.id}`, title: k.title, keywords: k.keywords, content: k.content, actions: SUPPORT_ACTION_IDS.includes(k.cta) ? [k.cta] : [] })),
    ];
    const { data: hist } = await db.from('support_messages').select('sender, content').eq('ticket_id', ticket.id).in('sender', ['user', 'bot']).order('created_at', { ascending: false }).limit(9);
    const history = (hist ?? []).reverse();
    const recentUser = history.filter((m: any) => m.sender === 'user').slice(-3).map((m: any) => m.content).join(' ');
    const hits = retrieve(`${text} ${recentUser}`, docs, 3);
    const topic = hits[0]?.doc.title ?? ticket.topic ?? null;

    if (!hits.length || hits[0].score < 3) {
      await db.from('support_tickets').update({ ...base, topic }).eq('id', ticket.id);
      await addMsg(ticket.id, 'bot', FALLBACK, { actions: ['talk_human'], low_confidence: true });
      return json({ ok: true });
    }

    const apiKey = Deno.env.get('LOVABLE_API_KEY');
    const snippets = hits.map((h) => `## ${h.doc.title}\n${h.doc.content}\nAções relacionadas: ${(h.doc.actions ?? []).join(', ') || 'nenhuma'}`).join('\n\n');
    const input = [
      { role: 'system', content: `${SYSTEM}\n\n# CONTEXTO ATUAL\n${contextText(ctx)}\n\n# TRECHOS DA BASE\n${snippets}` },
      ...history.map((m: any) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.content })),
    ];
    const r = apiKey ? await askModel(apiKey, input, req.signal) : { status: 401, data: null };
    await db.from('support_tickets').update({ ...base, topic }).eq('id', ticket.id);

    if (!r.data) {
      console.error('operai-support model status', r.status);
      const msg = r.status === 429 ? 'Muitas mensagens ao mesmo tempo. Tente de novo em alguns segundos ou fale com um atendente.'
        : 'Não consegui responder agora. Posso encaminhar você para um atendente.';
      await addMsg(ticket.id, 'bot', msg, { actions: ['talk_human'], error: r.status });
      return json({ ok: true });
    }
    const actions = [...new Set((r.data.actions ?? []).filter((a): a is SupportActionId => SUPPORT_ACTION_IDS.includes(a as SupportActionId)))].slice(0, 2);
    if (r.data.needs_human && !actions.includes('talk_human')) actions.push('talk_human');
    const answer = redactSecrets(String(r.data.answer || FALLBACK)).text;
    await addMsg(ticket.id, 'bot', answer, { actions, sources: hits.map((h) => h.doc.id), feedback: true, needs_human: !!r.data.needs_human });
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return new Response(null, { status: 499, headers: cors });
    console.error('operai-support error', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'Erro inesperado.' }, 500);
  }
});
