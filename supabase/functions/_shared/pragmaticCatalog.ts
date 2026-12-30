// Contract for the proposed /catalog/v1 HTTPS API. Never use this feed for wager signals.
declare const Deno: { env: { get(key: string): string | undefined } };
export const allowedTables = ['203', '205', '237'] as const;
export type CatalogRound = {
  seq: string; provider: 'pragmatic'; game_type: 'roulette'; table_id: string;
  table_name: string; game_id: string; number: number; observed_at: string;
};
const decimal = (value: unknown): value is string => typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value) && value.length <= 18;
export const numericSeq = (value: string) => BigInt(value);
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function validatePage(data: unknown, mode: 'snapshot' | 'incremental', tables: readonly string[], after = '0') {
  if (!data || typeof data !== 'object') throw new Error('invalid_envelope');
  const page = data as Record<string, unknown>;
  const cursor = mode === 'snapshot' ? page.high_watermark : page.next_cursor;
  if (page.mode !== mode || !uuid(page.source_instance_id) || !decimal(cursor) ||
      !Array.isArray(page.items) || page.items.length > (mode === 'snapshot' ? 300 : 1000) ||
      numericSeq(cursor) < numericSeq(after) || (mode === 'incremental' && typeof page.has_more !== 'boolean')) {
    throw new Error('invalid_envelope');
  }
  const seen = new Map<string, number>();
  let previous = mode === 'snapshot' ? -1n : numericSeq(after);
  for (const raw of page.items) {
    const row = raw as CatalogRound;
    if (!row || row.provider !== 'pragmatic' || row.game_type !== 'roulette' ||
        !tables.includes(row.table_id) || typeof row.table_name !== 'string' || !row.table_name.trim() || row.table_name.length > 200 ||
        typeof row.game_id !== 'string' || !row.game_id.trim() || row.game_id.length > 200 ||
        !Number.isInteger(row.number) || row.number < 0 || row.number > 36 ||
        !decimal(row.seq) || numericSeq(row.seq) > numericSeq(cursor) ||
        numericSeq(row.seq) <= previous || typeof row.observed_at !== 'string' ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(row.observed_at) ||
        !Number.isFinite(Date.parse(row.observed_at))) throw new Error('invalid_round');
    const key = `${row.table_id}:${row.game_id}`;
    if (seen.has(key)) throw new Error(seen.get(key) === row.number ? 'duplicate_round_identity' : 'duplicate_round_conflict');
    seen.set(key, row.number);
    previous = numericSeq(row.seq);
  }
  if (mode === 'incremental' && page.has_more && (!page.items.length || numericSeq(cursor) !== previous)) {
    throw new Error('invalid_pagination');
  }
  return page as { source_instance_id: string; items: CatalogRound[]; next_cursor?: string; high_watermark?: string; has_more?: boolean };
}

export function catalogConfig() {
  const missing = ['CATALOG_API_BASE_URL', 'CATALOG_API_TOKEN', 'CATALOG_PRODUCT_ID', 'CATALOG_TABLE_IDS', 'CATALOG_POLL_INTERVAL_SECONDS']
    .filter((key) => !Deno.env.get(key)?.trim());
  const base = Deno.env.get('CATALOG_API_BASE_URL')?.trim() ?? '';
  const tables = (Deno.env.get('CATALOG_TABLE_IDS') ?? '').split(',').map((id) => id.trim());
  const interval = Number(Deno.env.get('CATALOG_POLL_INTERVAL_SECONDS'));
  if (!missing.length && (!/^https:\/\/[^/]+\/catalog\/v1\/?$/.test(base) ||
      !Number.isInteger(interval) || interval < 5 ||
      tables.length === 0 || tables.some((id) => !allowedTables.includes(id as typeof allowedTables[number])) ||
      new Set(tables).size !== tables.length)) throw new Error('invalid_catalog_configuration');
  return { missing, base: base.replace(/\/$/, ''), token: Deno.env.get('CATALOG_API_TOKEN') ?? '',
    productId: Deno.env.get('CATALOG_PRODUCT_ID')?.trim() ?? '', tables,
    subscriptionKey: `pragmatic:v1:${[...tables].sort().join(',')}` };
}

export class CatalogHttpError extends Error {
  constructor(public status: number, public retryAfter: string | null) { super(`catalog_http_${status}`); }
}
export async function catalogGet(base: string, token: string, path: string, params?: Record<string, string>) {
  const url = new URL(`${base}${path}`);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new CatalogHttpError(res.status, res.headers.get('Retry-After'));
  return await res.json();
}
