// Cliente server-only da Evolution API. A chave nunca sai daqui nem vai para logs.
export type EvoSendResult = { ok: true; id: string | null } | { ok: false; error: string };
import type { MediaType } from './supportMedia.ts';
export type { MediaType } from './supportMedia.ts';

function cfg() {
  const url = (Deno.env.get('EVOLUTION_API_URL') ?? '').replace(/\/+$/, '');
  // Aceita também VOLUTION_API_KEY (nome cadastrado com erro de digitação em Secrets).
  const key = Deno.env.get('EVOLUTION_API_KEY') || Deno.env.get('VOLUTION_API_KEY') || '';
  const instance = Deno.env.get('EVOLUTION_INSTANCE_NAME') ?? '';
  if (!url || !key || !instance) return null;
  return { url, key, instance };
}

export function evolutionConfigured() { return !!cfg(); }
export function evolutionInstance() { return Deno.env.get('EVOLUTION_INSTANCE_NAME') ?? ''; }

/** Normaliza para dígitos E.164 (padrão BR: adiciona 55 quando faltar). null se inválido. */
export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  let d = String(raw).split('@')[0].split(':')[0].replace(/\D/g, '');
  if (!d) return null;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length < 12 || d.length > 15) return null;
  return d;
}

export const maskPhone = (p: string | null | undefined) => (p ? `${p.slice(0, 4)}****${p.slice(-2)}` : '—');

const OPT_OUT = new Set(['parar', 'sair', 'cancelar', 'stop', 'descadastrar', 'remover', 'nao quero mais']);
export function isOptOutText(text: string) {
  const t = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  return OPT_OUT.has(t);
}

async function post(path: string, body: unknown): Promise<EvoSendResult> {
  const c = cfg();
  if (!c) return { ok: false, error: 'evolution_not_configured' };
  try {
    const res = await fetch(`${c.url}${path}/${encodeURIComponent(c.instance)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: c.key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${text.replace(/https?:\/\/[^\s"<>]+/g, '[URL removida]').split(c.key).join('[chave removida]').slice(0, 300)}` };
    let id: string | null = null;
    try { const j = JSON.parse(text); id = j?.key?.id ?? j?.data?.key?.id ?? null; } catch { /* ignore */ }
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Tempo de envio excedido; entrega não confirmada.' : 'network_error' };
  }
}

export const sendText = (phone: string, text: string) => post('/message/sendText', { number: phone, text });
export const sendMedia = (phone: string, mediaUrl: string, type: MediaType, caption?: string, fileName?: string) =>
  post('/message/sendMedia', { number: phone, mediatype: type, media: mediaUrl, ...(caption ? { caption } : {}), ...(fileName ? { fileName } : {}) });

/** Consulta se o número possui WhatsApp, sem enviar mensagem. true/false, ou null quando não foi possível verificar. */
export async function hasWhatsapp(phone: string): Promise<boolean | null> {
  const c = cfg();
  const number = normalizePhone(phone);
  if (!c || !number) return null;
  try {
    const res = await fetch(`${c.url}/chat/whatsappNumbers/${encodeURIComponent(c.instance)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key },
      body: JSON.stringify({ numbers: [number] }), signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    const row = Array.isArray(j) ? j[0] : null;
    return typeof row?.exists === 'boolean' ? row.exists : null;
  } catch { return null; }
}

/** Comparação em tempo constante. */
export function safeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Baixa a mídia de uma mensagem recebida (base64 via Evolution). null se falhar. */
export async function fetchMediaBase64(message: unknown): Promise<{ base64: string; mimetype: string | null; fileName: string | null } | null> {
  const c = cfg();
  if (!c) return null;
  try {
    const res = await fetch(`${c.url}/chat/getBase64FromMediaMessage/${encodeURIComponent(c.instance)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key },
      body: JSON.stringify({ message, convertToMp4: false }), signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    if (!j?.base64) return null;
    return { base64: String(j.base64), mimetype: j.mimetype ?? null, fileName: j.fileName ?? null };
  } catch { return null; }
}
