/**
 * Extrai a mensagem real retornada por uma Edge Function.
 * O supabase-js entrega apenas "Edge Function returned a non-2xx status code",
 * escondendo o corpo da resposta.
 */
export async function edgeErrorMessage(err: unknown, fallback = 'Erro inesperado'): Promise<string> {
  const anyErr = err as { message?: string; context?: Response };
  try {
    const res = anyErr?.context;
    if (res && typeof res.clone === 'function') {
      const body = await res.clone().json().catch(() => null);
      const msg = body?.error || body?.message;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
  } catch {
    /* ignora */
  }
  return anyErr?.message || fallback;
}
