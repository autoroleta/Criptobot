// Cliente Supabase da conta CripTrade (cashbet) — usado SÓ para o login do módulo
// de indicadores. O usuário entra com o mesmo e-mail e senha do CripTrade.
// Valores públicos (URL + publishable key + tenant), iguais aos do jogo.
import { createClient } from "@supabase/supabase-js";

const CASHBET_URL = "https://zyrwtxiuocjyhjolyehr.supabase.co";
const CASHBET_KEY = "sb_publishable_nxHgOUZWX9NkhBLLtUWDNw_E-zgaHPJ";
export const FF_TENANT_ID = "a17f0e36-b69e-4c29-bf1c-382d97405190";

const isNewKey = (v: string) => v.startsWith("sb_publishable_") || v.startsWith("sb_secret_");

// As chaves sb_publishable_ são opacas (não JWT): não podem ir como Bearer; e o tenant vai no header.
function patchedFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((val, k) => headers.set(k, val));
    if (isNewKey(key) && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    headers.set("x-tenant-id", FF_TENANT_ID);
    return fetch(input, { ...init, headers });
  };
}

// storageKey próprio do módulo para não colidir com a sessão do jogo (ff_supa_auth).
export const cashbet = createClient(CASHBET_URL, CASHBET_KEY, {
  auth: { storageKey: "ind_criptrade_auth", persistSession: true, autoRefreshToken: true },
  global: { fetch: patchedFetch(CASHBET_KEY) },
});

// Traduz mensagens comuns de erro do Supabase para PT-BR (motivo específico, nunca genérico).
export function traduzErroLogin(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail no CripTrade antes de entrar.";
  if (m.includes("too many")) return "Muitas tentativas. Aguarde um instante e tente de novo.";
  if (m.includes("network")) return "Falha de conexão. Verifique sua internet.";
  return msg || "Não foi possível entrar.";
}
