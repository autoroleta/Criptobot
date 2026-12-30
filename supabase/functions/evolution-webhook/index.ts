// Webhook de entrada da Evolution API (WhatsApp). Valida header secreto, é idempotente
// por provider_message_id e ignora mensagens enviadas por nós (fromMe) para evitar loop.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { phoneVariants } from '../_shared/phone.ts';
import { evolutionInstance, isOptOutText, maskPhone, normalizePhone, safeEqual, sendText, fetchMediaBase64 } from '../_shared/evolution.ts';

const ok = (b: unknown = { ok: true }, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const OPT_OUT_REPLY = 'Pronto. Você não receberá mais mensagens automáticas do OperAI. Se precisar de suporte, é só escrever aqui.';
const STATUS_MAP: Record<string, string> = { PENDING: 'sent', SERVER_ACK: 'sent', DELIVERY_ACK: 'delivered', READ: 'read', PLAYED: 'read', ERROR: 'failed' };

function textOf(m: any): string {
  const msg = m?.message ?? {};
  return String(msg.conversation ?? msg.extendedTextMessage?.text ?? msg.imageMessage?.caption ?? msg.videoMessage?.caption ?? msg.buttonsResponseMessage?.selectedDisplayText ?? msg.listResponseMessage?.title ?? '').slice(0, 4000);
}
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'application/pdf': 'pdf' };
async function storeMedia(db: any, m: any, ticketId: string, kind: string) {
  const msg = m?.message ?? {};
  const inner = msg[`${kind}Message`] ?? {};
  const b = m?.message?.base64 ? { base64: m.message.base64, mimetype: inner.mimetype ?? null, fileName: inner.fileName ?? null } : await fetchMediaBase64(m);
  if (!b) return [];
  const raw = b.base64.includes(',') ? b.base64.split(',').pop()! : b.base64;
  const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > 50 * 1024 * 1024) return [];
  const type = String(b.mimetype ?? inner.mimetype ?? 'application/octet-stream').split(';')[0].trim();
  const ext = EXT[type] ?? (type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '');
  const name = (b.fileName ?? inner.fileName ?? `${kind}.${ext}`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
  const path = `whatsapp/${ticketId}/${crypto.randomUUID()}-${name}`;
  const { error } = await db.storage.from('support-uploads').upload(path, bytes, { contentType: type, upsert: false });
  if (error) { console.error('evolution-webhook media upload failed', error.message); return []; }
  return [{ path, name, type: kind === 'sticker' ? 'image/webp' : type, size: bytes.length }];
}
function mediaKind(m: any): string | null {
  const msg = m?.message ?? {};
  for (const k of ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage']) if (msg[k]) return k.replace('Message', '');
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return ok({ error: 'method' }, 405);
  const secret = Deno.env.get('EVOLUTION_WEBHOOK_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('x-operai-webhook-secret') ?? '', secret)) return ok({ error: 'unauthorized' }, 401);

  const payload = await req.json().catch(() => null);
  if (!payload) return ok({ ignored: 'invalid_json' });
  const inst = evolutionInstance();
  if (inst && payload.instance && String(payload.instance) !== inst) return ok({ ignored: 'instance' });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const event = String(payload.event ?? '').toLowerCase().replace(/_/g, '.');
  const items = Array.isArray(payload.data) ? payload.data : [payload.data];

  try {
    if (event === 'connection.update') {
      const d = items[0] ?? {};
      await db.from('whatsapp_connection_events').insert({ state: d.state ?? null, raw: { state: d.state ?? null, statusReason: d.statusReason ?? null } });
      return ok();
    }

    if (event === 'messages.update') {
      for (const d of items) {
        const id = d?.keyId ?? d?.key?.id; const st = STATUS_MAP[String(d?.status ?? '').toUpperCase()];
        if (!id || !st) continue;
        const now = new Date().toISOString();
        await db.from('support_messages').update({ delivery_status: st, status_updated_at: now }).eq('channel', 'whatsapp').eq('provider_message_id', id);
      }
      return ok();
    }

    if (event !== 'messages.upsert') return ok({ ignored: event });

    for (const m of items) {
      const key = m?.key ?? {};
      const jid = String(key.remoteJid ?? '');
      if (key.fromMe === true) continue; // nossas próprias mensagens: evita loop
      if (!key.id || !jid || jid.endsWith('@g.us') || jid.includes('broadcast') || jid.endsWith('@newsletter')) continue;
      const phone = normalizePhone(jid.endsWith('@lid') ? key.remoteJidAlt ?? key.senderPn : jid);
      if (!phone) continue;
      const text = textOf(m); const media = mediaKind(m);
      const content = text || (media ? `[${media}]` : '[mensagem]');
      const now = new Date().toISOString();

      // Contato (cria se não existir; o primeiro contato iniciado pelo cliente vale como opt-in)
      const findContact = async () => (await db.from('whatsapp_contacts').select('*').in('phone_e164', [phone, ...phoneVariants(phone)]).order('created_at').limit(1).maybeSingle()).data;
      let contact = await findContact();
      if (!contact) {
        const local = phone.slice(2);
        const { data: prof } = await db.from('autoroleta_profiles').select('user_id,name,email').or(`phone.eq.${phone},phone.eq.+${phone},phone.eq.${local}`).limit(1).maybeSingle();
        const ins = await db.from('whatsapp_contacts').insert({
          phone_e164: phone, user_id: prof?.user_id ?? null, push_name: m?.pushName ?? prof?.name ?? null,
          opt_in_at: now, opt_in_source: 'inbound_first_message',
        }).select('*').single();
        contact = ins.data ?? await findContact();
      }
      if (!contact) continue;

      // Ticket aberto do contato
      const findOpen = () => db.from('support_tickets').select('*').eq('whatsapp_contact_id', contact!.id).not('status', 'in', '(resolved,closed)').maybeSingle();
      let { data: ticket } = await findOpen();
      if (!ticket) {
        let email: string | null = null;
        if (contact.user_id) email = (await db.from('autoroleta_profiles').select('email').eq('user_id', contact.user_id).maybeSingle()).data?.email ?? null;
        const ins = await db.from('support_tickets').insert({
          user_id: contact.user_id, channel: 'whatsapp', whatsapp_contact_id: contact.id, phone, email,
          name: contact.push_name ?? m?.pushName ?? null, status: 'new', handled_by: 'human', escalated_at: now, topic: 'WhatsApp',
        }).select('*').single();
        ticket = ins.data ?? (await findOpen()).data;
      }
      if (!ticket) continue;

      // Idempotência por message id
      const { data: inserted, error: insErr } = await db.from('support_messages').insert({
        ticket_id: ticket.id, sender: 'user', content, channel: 'whatsapp', direction: 'inbound',
        provider_message_id: String(key.id), delivery_status: 'received', metadata: media ? { media } : {},
        created_at: m?.messageTimestamp ? new Date(Number(m.messageTimestamp) * 1000).toISOString() : now,
      }).select('id').maybeSingle();
      if (insErr || !inserted) continue; // duplicada
      if (media) {
        const att = await storeMedia(db, m, ticket.id, media).catch(() => []);
        if (att.length) await db.from('support_messages').update({ attachments: att, ...(text ? {} : { content: '' }) }).eq('id', inserted.id);
      }

      await db.from('support_tickets').update({
        last_message_at: now, unread_admin: (ticket.unread_admin ?? 0) + 1,
        status: ticket.status === 'waiting_user' ? 'in_progress' : ticket.status,
      }).eq('id', ticket.id);

      const patch: Record<string, unknown> = { last_inbound_at: now, updated_at: now };
      if (m?.pushName && !contact.push_name) patch.push_name = m.pushName;
      const optOut = text && isOptOutText(text);
      if (optOut && !contact.opt_out_at) { patch.opt_out_at = now; patch.opt_out_reason = text.slice(0, 40); }
      await db.from('whatsapp_contacts').update(patch).eq('id', contact.id);

      // Resposta do cliente cancela follow-ups reservados e ainda não enviados
      await db.from('followup_logs').update({ status: 'cancelled', error_message: 'customer_replied' }).eq('whatsapp_contact_id', contact.id).eq('status', 'reserved');

      if (optOut && !contact.opt_out_at) {
        const r = await sendText(phone, OPT_OUT_REPLY);
        await db.from('support_messages').insert({
          ticket_id: ticket.id, sender: 'system', content: OPT_OUT_REPLY, channel: 'whatsapp', direction: 'outbound',
          provider_message_id: r.ok ? r.id : null, delivery_status: r.ok ? 'sent' : 'failed', delivery_error: r.ok ? null : r.error,
          status_updated_at: now, metadata: { kind: 'opt_out' },
        });
        console.log('evolution-webhook opt-out', maskPhone(phone));
      }
    }
    return ok();
  } catch (e) {
    console.error('evolution-webhook error', e instanceof Error ? e.message : 'unknown');
    return ok({ ok: false }); // 200 para a Evolution não reenviar em loop
  }
});
