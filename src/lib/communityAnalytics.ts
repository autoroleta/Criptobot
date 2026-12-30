import { supabase } from '@/integrations/supabase/client';

export type CommunityEvent =
  | 'community_page_view'
  | 'community_cta_click'
  | 'community_whatsapp_click';

export type CommunityCtaPosition = 'hero' | 'curiosity' | 'final' | 'mobile_sticky';

const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'campaign_id',
  'adset_id',
  'ad_id',
] as const;

const REGULATED_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR',
  'GR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO',
  'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'GB', 'CH',
]);

const SESSION_KEY = 'community_session_id';
const REGION_KEY = 'community_region';
let regionPromise: Promise<string | null> | null = null;

function safeStorage(storage: Storage, key: string, value?: string) {
  try {
    if (value === undefined) return storage.getItem(key);
    storage.setItem(key, value);
    return value;
  } catch {
    return null;
  }
}

export function captureCommunityAttribution(search: string) {
  const params = new URLSearchParams(search);
  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key)?.trim();
    if (!value) continue;
    safeStorage(sessionStorage, key, value);
    safeStorage(localStorage, `iaroleta_${key}`, value);
  }
}

function attributionValue(key: (typeof ATTRIBUTION_KEYS)[number]) {
  return safeStorage(sessionStorage, key) || safeStorage(localStorage, `iaroleta_${key}`);
}

function sessionId() {
  const existing = safeStorage(sessionStorage, SESSION_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  safeStorage(sessionStorage, SESSION_KEY, created);
  return created;
}

function deviceType() {
  const ua = navigator.userAgent;
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

async function resolveRegion(): Promise<string | null> {
  const cached = safeStorage(sessionStorage, REGION_KEY);
  if (cached) return cached === 'UNKNOWN' ? null : cached;
  if (regionPromise) return regionPromise;

  regionPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch('/cdn-cgi/trace', {
        signal: controller.signal,
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('region unavailable');
      const match = (await response.text()).match(/^loc=([A-Z0-9]{2})$/m);
      const country = match?.[1];
      if (!country || country === 'XX' || country === 'T1') throw new Error('unknown region');
      safeStorage(sessionStorage, REGION_KEY, country);
      return country;
    } catch {
      safeStorage(sessionStorage, REGION_KEY, 'UNKNOWN');
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  })();

  return regionPromise;
}

/**
 * Single source of truth for the Meta consent/region gate.
 * Blocks regulated regions and unknown regions.
 */
export async function isMetaTrackingAllowed(): Promise<boolean> {
  const country = await resolveRegion();
  if (!country) return false;
  return !REGULATED_COUNTRIES.has(country);
}

async function sendMetaLead(position: CommunityCtaPosition) {
  if (!(await isMetaTrackingAllowed())) return;
  const { trackMetaEvent } = await import('./metaPixel');
  // Fire-and-forget: the caller's redirect must never wait for fbevents.js.
  // The page gives the request a short capped slack before navigating away.
  void trackMetaEvent('Lead', {
    content_name: 'Comunidade IA Roleta',
    content_category: 'WhatsApp Community',
    cta_position: position,
  });
}

export async function trackCommunityEvent(
  eventName: CommunityEvent,
  ctaPosition?: CommunityCtaPosition,
) {
  const payload = {
    event_name: eventName,
    cta_position: ctaPosition ?? null,
    utm_source: attributionValue('utm_source'),
    utm_medium: attributionValue('utm_medium'),
    utm_campaign: attributionValue('utm_campaign'),
    utm_content: attributionValue('utm_content'),
    utm_term: attributionValue('utm_term'),
    fbclid: attributionValue('fbclid'),
    campaign_id: attributionValue('campaign_id'),
    adset_id: attributionValue('adset_id'),
    ad_id: attributionValue('ad_id'),
    session_id: sessionId(),
    page_path: '/comunidade',
    referrer: document.referrer || null,
    device_type: deviceType(),
  };

  const win = window as Window & {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  };
  win.dataLayer?.push({ event: eventName, ...payload });
  win.gtag?.('event', eventName, payload);

  const insert = (supabase.from('community_events') as any).insert(payload);
  if (eventName === 'community_whatsapp_click' && ctaPosition) {
    await Promise.allSettled([insert, sendMetaLead(ctaPosition)]);
    return;
  }
  await insert;
}