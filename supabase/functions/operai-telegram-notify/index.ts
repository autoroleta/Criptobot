// Bot de avisos do OperAI no Telegram: vínculo (/start CODIGO), envio da fila e configuração do webhook.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/iautobet.ts';

const TOKEN = Deno.env.get('TELEGRAM_OPERAI_NOTIFY_BOT_TOKEN') ?? '';
const API = `https://api.telegram.org/bot${TOKEN}`;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

async function webhookSecret() {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`operai-notify:${TOKEN}`));
  return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function tg(method: string, body: unknown) {
  const r = await fetch(`${API}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

async function dispatch() {
  const { data: rows } = await db.from('operai_telegram_outbox').select('id, chat_id, text, attempts, action, delete_message_id, operation_id').eq('status', 'pending').order('id').limit(25);
  let sent = 0;
  for (const row of rows ?? []) {
    // claim
    const { data: claimed } = await db.from('operai_telegram_outbox').update({ status: 'sending', attempts: row.attempts + 1 }).eq('id', row.id).eq('status', 'pending').select('id').maybeSingle();
    if (!claimed) continue;
    if (row.action === 'delete') {
      const d = await tg('deleteMessage', { chat_id: row.chat_id, message_id: row.delete_message_id });
      await db.from('operai_telegram_outbox').update({ status: d.data?.ok ? 'sent' : 'failed', sent_at: new Date().toISOString(), error: d.data?.ok ? null : JSON.stringify(d.data).slice(0, 300) }).eq('id', row.id);
      continue;
    }
    const r = await tg('sendMessage', { chat_id: row.chat_id, text: row.text, disable_web_page_preview: true });
    if (r.data?.ok) {
      sent++;
      await db.from('operai_telegram_outbox').update({ status: 'sent', sent_at: new Date().toISOString(), error: null, tg_message_id: r.data?.result?.message_id ?? null }).eq('id', row.id);
      // corrida: se um gale/resultado mais novo da mesma operação já entrou, apaga esta na hora
      if (row.operation_id && r.data?.result?.message_id) {
        const { data: newer } = await db.from('operai_telegram_outbox').select('id').eq('operation_id', row.operation_id).eq('action', 'send').gt('id', row.id).limit(1).maybeSingle();
        if (newer) await tg('deleteMessage', { chat_id: row.chat_id, message_id: r.data.result.message_id });
      }
    } else {
      const err = `[${r.status}] ${JSON.stringify(r.data).slice(0, 300)}`;
      const blocked = r.status === 403;
      const retry = !blocked && r.status === 429 && row.attempts + 1 < 3;
      await db.from('operai_telegram_outbox').update({ status: retry ? 'pending' : 'failed', error: err }).eq('id', row.id);
      if (blocked) await db.from('operai_telegram_links').update({ chat_id: null, linked_at: null }).eq('chat_id', row.chat_id);
    }
  }
  return { sent };
}

const MENU = { inline_keyboard: [
  [{ text: '🟢 Ligar Demo', callback_data: 'ligar_demo' }, { text: '🔴 Desligar', callback_data: 'desligar' }],
  [{ text: '🔁 Trocar para Demo', callback_data: 'trocar_demo' }, { text: '🔁 Trocar para Real', callback_data: 'trocar_real' }],
  [{ text: '📊 Resumo da sessão', callback_data: 'resumo' }, { text: '⚙️ Gestão', callback_data: 'gestao' }],
  [{ text: '🤖 Status', callback_data: 'status' }],
] };
const CMDS = ['ligar_demo', 'ligar_real', 'desligar', 'trocar_demo', 'trocar_real', 'resumo', 'gestao', 'status'];

// Envia o menu e apaga o menu anterior do mesmo chat, para ficar só o mais atual.
async function sendMenu(chatId: number, text: string) {
  const { data: link } = await db.from('operai_telegram_links').select('menu_message_id').eq('chat_id', chatId).maybeSingle();
  const r = await tg('sendMessage', { chat_id: chatId, text, reply_markup: MENU });
  const newId = r.data?.result?.message_id ?? null;
  if (newId) {
    await db.from('operai_telegram_links').update({ menu_message_id: newId }).eq('chat_id', chatId);
    if (link?.menu_message_id && link.menu_message_id !== newId) await tg('deleteMessage', { chat_id: chatId, message_id: link.menu_message_id });
  }
}

async function runCommand(chatId: number, cmd: string) {
  const { data, error } = await db.rpc('operai_telegram_bot_command', { p_chat_id: chatId, p_cmd: cmd });
  const text = error ? 'Não foi possível concluir agora. Tente de novo em instantes.' : String(data);
  if (error) console.error('bot command failed', cmd, error.message);
  await sendMenu(chatId, text);
}

async function handleUpdate(update: any) {
  const cq = update?.callback_query;
  if (cq?.message?.chat?.id) {
    await tg('answerCallbackQuery', { callback_query_id: cq.id });
    if (cq.message.chat.type === 'private' && CMDS.includes(cq.data)) await runCommand(cq.message.chat.id, cq.data);
    return;
  }
  const msg = update?.message;
  const chatId = msg?.chat?.id;
  if (!chatId || msg?.chat?.type !== 'private') return;
  const text = String(msg.text ?? '').trim();
  const start = text.match(/^\/start(?:\s+([a-f0-9]{24}))?$/i);
  if (start) {
    const code = start[1]?.toLowerCase();
    if (!code) {
      await tg('sendMessage', { chat_id: chatId, text: 'Olá! Para receber os avisos do OperAI, abra o OperAI e toque em "Conectar Telegram".' });
      return;
    }
    const { data: link } = await db.from('operai_telegram_links').select('user_id, code_expires_at').eq('link_code', code).maybeSingle();
    if (!link || new Date(link.code_expires_at).getTime() < Date.now()) {
      await tg('sendMessage', { chat_id: chatId, text: 'Esse link expirou. Abra o OperAI e toque em "Conectar Telegram" de novo.' });
      return;
    }
    // um chat por conta: solta vínculo anterior desse chat
    await db.from('operai_telegram_links').update({ chat_id: null, linked_at: null }).eq('chat_id', chatId).neq('user_id', link.user_id);
    await db.from('operai_telegram_links').update({
      chat_id: chatId, telegram_username: msg.from?.username ?? null, linked_at: new Date().toISOString(),
      link_code: null, code_expires_at: null, updated_at: new Date().toISOString(),
    }).eq('user_id', link.user_id);
    await sendMenu(chatId, '✅ Telegram conectado ao OperAI!\n\nVocê vai receber aqui: entradas e resultados, Stop Win/Stop Loss, robô ligado/desligado e respostas do suporte.\n\nPara parar, mande /parar.\n\nUse o menu abaixo para controlar o robô.');
    return;
  }
  if (/^\/(parar|stop)$/i.test(text)) {
    await db.from('operai_telegram_links').update({ chat_id: null, linked_at: null }).eq('chat_id', chatId);
    await tg('sendMessage', { chat_id: chatId, text: 'Avisos desligados. Para voltar, conecte de novo pelo OperAI.' });
    return;
  }
  const cmd = text.replace(/^\//, '').split('@')[0].toLowerCase();
  if (CMDS.includes(cmd)) return runCommand(chatId, cmd);
  await runCommand(chatId, 'status');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!TOKEN) return json({ error: 'bot_not_configured' }, 503);
  const action = new URL(req.url).searchParams.get('action') ?? 'webhook';
  try {
    if (action === 'dispatch') return json(await dispatch());
    if (action === 'info') {
      const r = await tg('getMe', {});
      return json({ username: r.data?.result?.username ?? null });
    }
    if (action === 'setup') {
      const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/operai-telegram-notify?action=webhook`;
      const r = await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'callback_query'] });
      return json(r.data, r.status);
    }
    // webhook
    if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== await webhookSecret()) return new Response('Unauthorized', { status: 401 });
    await handleUpdate(await req.json().catch(() => null));
    return json({ ok: true });
  } catch (e) {
    console.error('operai-telegram-notify error', String(e));
    return json({ error: String(e) }, 500);
  }
});
