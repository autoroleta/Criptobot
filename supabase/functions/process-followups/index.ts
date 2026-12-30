import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { maskPhone, normalizePhone, sendMedia, sendText } from "../_shared/evolution.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TELEGRAM_ROLETA_BOT_TOKEN = Deno.env.get("TELEGRAM_ROLETA_BOT_TOKEN")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function sendTelegramMessage(token: string, chatId: number, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
  });
  return res.ok;
}

async function sendTelegramPhoto(token: string, chatId: number, photoUrl: string, caption: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, photo: photoUrl, caption, parse_mode: "Markdown" }),
  });
  return res.ok;
}

async function sendTelegramVideo(token: string, chatId: number, videoUrl: string, caption: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendVideo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, video: videoUrl, caption, parse_mode: "Markdown" }),
  });
  return res.ok;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const reqBody = await req.json().catch(() => ({}));
    const { product = 'roleta' } = reqBody;
    if (product !== 'roleta') {
      return new Response(JSON.stringify({ error: 'Unsupported product' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const token = TELEGRAM_ROLETA_BOT_TOKEN;
    const usersTable = 'telegram_users_roleta';

    // Get active sequences for this product
    const { data: sequences, error: seqError } = await supabase
      .from('followup_sequences')
      .select('*')
      .eq('product', product)
      .eq('is_active', true)
      .order('sort_order');

    if (seqError || !sequences?.length) {
      return new Response(JSON.stringify({ sent: 0, message: 'No active sequences' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let totalSent = 0;

    // For each sequence, find eligible users
    for (const seq of sequences) {
      if (!['telegram', 'both'].includes(seq.channel ?? 'telegram')) continue;
      const delayMs = seq.delay_hours * 60 * 60 * 1000;
      const cutoffTime = new Date(Date.now() - delayMs).toISOString();

      // Get users in this step who haven't been updated since the delay
      const { data: users, error: usersError } = await supabase
        .from(usersTable)
        .select('*')
        .eq('step', seq.target_step)
        .lt('updated_at', cutoffTime);

      if (usersError || !users?.length) continue;

      for (const user of users) {
        // Check if we already sent this sequence to this user
        const { data: existingLog } = await supabase
          .from('followup_logs')
          .select('id')
          .eq('sequence_id', seq.id)
          .eq('telegram_user_id', user.id)
          .eq('status', 'sent')
          .maybeSingle();

        if (existingLog) continue;

        // Replace template variables
        const nome = user.first_name || "parceiro(a)";
        const messageText = seq.message_text.replace(/\{nome\}/gi, nome);

        // Send message
        let success = false;
        try {
          if (seq.media_type === 'image' && seq.media_url) {
            success = await sendTelegramPhoto(token, user.telegram_id, seq.media_url, messageText);
          } else if (seq.media_type === 'video' && seq.media_url) {
            success = await sendTelegramVideo(token, user.telegram_id, seq.media_url, messageText);
          } else {
            success = await sendTelegramMessage(token, user.telegram_id, messageText);
          }
        } catch (err) {
          console.error(`Error sending to ${user.telegram_id}:`, err);
        }

        // Log the attempt
        await supabase.from('followup_logs').insert({
          sequence_id: seq.id,
          telegram_user_id: user.id,
          telegram_id: user.telegram_id,
          product,
          status: success ? 'sent' : 'failed',
          error_message: success ? null : 'Failed to send',
        });

        if (success) totalSent++;
      }
    }

    const wa = await processWhatsapp(sequences, reqBody);

    return new Response(JSON.stringify({ sent: totalSent + wa.sent, telegram: totalSent, whatsapp: wa }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error processing followups:', error);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// ---------- WhatsApp (Evolution) ----------
// Envia só com telefone válido, opt-in, sem opt-out, sem resposta recente e sem pausa.
// Idempotência: reserva idempotency_key única antes de enviar; rodar duas vezes não duplica.
async function processWhatsapp(sequences: any[], body: any) {
  const mode = (Deno.env.get('WHATSAPP_FOLLOWUP_MODE') ?? 'off').toLowerCase();
  const out = { mode, sent: 0, dry_run: 0, skipped: 0, failed: 0 };
  if (mode !== 'live' && mode !== 'dry_run') return out;
  const seqs = sequences.filter((s) => ['whatsapp', 'both'].includes(s.channel));
  if (!seqs.length) return out;
  const onlyPhone = normalizePhone(body?.only_phone);

  let q = supabase.from('whatsapp_contacts').select('*').not('opt_in_at', 'is', null).is('opt_out_at', null).limit(500);
  if (onlyPhone) q = q.eq('phone_e164', onlyPhone);
  const { data: contacts } = await q;
  const now = Date.now();

  for (const seq of seqs) {
    for (const c of contacts ?? []) {
      const phone = normalizePhone(c.phone_e164);
      if (!phone) { out.skipped++; continue; }
      if (c.followup_paused_until && new Date(c.followup_paused_until).getTime() > now) { out.skipped++; continue; }
      const onboarding = seq.target_step === ONBOARDING_STEP;
      let profileName: string | null = null;
      if (onboarding) {
        const eligible = await onboardingEligibility(c, seq, now);
        if (!eligible.ok) { out.skipped++; console.log('wa onboarding skip', eligible.reason, maskPhone(phone)); continue; }
        profileName = eligible.name;
      } else {
        const anchor = new Date(c.last_inbound_at ?? c.opt_in_at).getTime();
        if (now - anchor < seq.delay_hours * 3600_000) { out.skipped++; continue; }
        // Conversa em atendimento humano ativo: não interromper
        const { data: open } = await supabase.from('support_tickets').select('id').eq('whatsapp_contact_id', c.id).in('status', ['new', 'in_progress', 'waiting_user']).maybeSingle();
        if (open && seq.is_promotional) { out.skipped++; continue; }
      }

      const key = `seq:${seq.id}:wa:${c.id}`;
      const { data: res, error } = await supabase.from('followup_logs').insert({
        sequence_id: seq.id, product: seq.product, channel: 'whatsapp', whatsapp_contact_id: c.id,
        status: 'reserved', dry_run: mode === 'dry_run', idempotency_key: key,
      }).select('id').maybeSingle();
      if (error || !res) { out.skipped++; continue; } // já reservado/enviado

      if (mode === 'dry_run') {
        await supabase.from('followup_logs').update({ status: 'dry_run' }).eq('id', res.id);
        out.dry_run++; continue;
      }
      // Revalida opt-out e resposta logo antes do envio
      const { data: fresh } = await supabase.from('whatsapp_contacts').select('opt_out_at,last_inbound_at').eq('id', c.id).maybeSingle();
      if (!fresh || fresh.opt_out_at || (fresh.last_inbound_at && fresh.last_inbound_at !== c.last_inbound_at)) {
        await supabase.from('followup_logs').update({ status: 'cancelled', error_message: 'opt_out_or_reply' }).eq('id', res.id).eq('status', 'reserved');
        out.skipped++; continue;
      }
      if (onboarding) {
        // Revalida elegibilidade completa (conexão 1win, atendimento humano, consentimento) antes do envio.
        const again = await onboardingEligibility(c, seq, Date.now());
        if (!again.ok) {
          await supabase.from('followup_logs').update({ status: 'cancelled', error_message: `onboarding_${again.reason}` }).eq('id', res.id).eq('status', 'reserved');
          out.skipped++; continue;
        }
      }
      const template = onboarding ? ONBOARDING_MESSAGE : String(seq.message_text);
      const text = template.replace(/\{nome\}/gi, profileName || c.push_name || 'parceiro(a)');
      const r = seq.media_url && (seq.media_type === 'image' || seq.media_type === 'video')
        ? await sendMedia(phone, seq.media_url, seq.media_type, text) : await sendText(phone, text);
      await supabase.from('followup_logs').update(r.ok
        ? { status: 'sent', provider_message_id: r.id, sent_at: new Date().toISOString() }
        : { status: 'failed', error_message: r.error.slice(0, 300) }).eq('id', res.id);
      if (r.ok) out.sent++; else { out.failed++; console.error('wa followup failed', maskPhone(phone)); }
    }
  }
  return out;
}

// ---------- Onboarding: cadastrado sem conta 1win conectada ----------
const ONBOARDING_STEP = 'operai_registered_not_connected';
const ONBOARDING_MESSAGE = 'Oi, {nome}! Aqui é do suporte OPERAI. Vi que seu cadastro ficou com uma etapa de configuração pendente. Se quiser, eu posso te ajudar a concluir por aqui. Responda SIM para continuar ou SAIR para não receber novas mensagens.';

type Eligibility = { ok: true; name: string | null } | { ok: false; reason: string };

async function onboardingEligibility(c: any, seq: any, now: number): Promise<Eligibility> {
  if (!c.user_id) return { ok: false, reason: 'no_user' };
  if (!c.opt_in_at || c.opt_out_at) return { ok: false, reason: 'contact_consent' };
  const { data: profile, error: profileError } = await supabase.from('autoroleta_profiles')
    .select('name,created_at,whatsapp_support_opt_in_at,whatsapp_support_opt_out_at')
    .eq('user_id', c.user_id).maybeSingle();
  if (profileError) return { ok: false, reason: 'profile_lookup_failed' };
  if (!profile) return { ok: false, reason: 'no_profile' };
  if (!profile.whatsapp_support_opt_in_at || profile.whatsapp_support_opt_out_at) return { ok: false, reason: 'profile_consent' };
  const registeredAt = new Date(profile.created_at).getTime();
  if (!Number.isFinite(registeredAt)) return { ok: false, reason: 'no_registration_time' };
  if (now - registeredAt < Number(seq.delay_hours ?? 0) * 3600_000) return { ok: false, reason: 'too_early' };
  if (c.last_inbound_at && new Date(c.last_inbound_at).getTime() >= registeredAt) return { ok: false, reason: 'replied_after_signup' };
  const { data: accounts, error: accountError } = await supabase.from('iautobet_accounts').select('user_id')
    .eq('user_id', c.user_id).or('connected.eq.true,gateway_connected.eq.true,gateway_on_table.eq.true').limit(1);
  if (accountError) return { ok: false, reason: 'account_lookup_failed' };
  if (accounts && accounts.length > 0) return { ok: false, reason: 'connected' };
  const { data: tickets, error: ticketError } = await supabase.from('support_tickets').select('id')
    .eq('whatsapp_contact_id', c.id).in('status', ['new', 'in_progress', 'waiting_user']).limit(1);
  if (ticketError) return { ok: false, reason: 'ticket_lookup_failed' };
  if (tickets && tickets.length > 0) return { ok: false, reason: 'human_support_open' };
  const first = String(profile.name ?? '').trim().split(/\s+/)[0] || null;
  return { ok: true, name: first };
}
