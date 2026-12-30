import { isMetaTrackingAllowed } from './communityAnalytics';

export const META_PIXEL_ID = '934550563049630';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

type PixelWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

let initPromise: Promise<boolean> | null = null;

const SCRIPT_LOAD_TIMEOUT_MS = 2500;

function injectLoader(): Promise<boolean> {
  const win = window as PixelWindow;
  if (win.fbq) return Promise.resolve(true);

  return new Promise<boolean>((resolve) => {
    const fbq: Fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue?.push(args);
    } as Fbq;

    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.push = fbq;
    win.fbq = fbq;
    if (!win._fbq) win._fbq = fbq;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.appendChild(script);

    // Safety net: never hang waiting for the network.
    setTimeout(() => finish(typeof win.fbq === 'function' && !!win.fbq.loaded), SCRIPT_LOAD_TIMEOUT_MS);
  });
}

/**
 * Loads and initialises the pixel once, only if the region gate allows it.
 * Resolves `true` only after fbevents.js actually finished loading, so events
 * fired afterwards are sent right away instead of sitting in the stub queue.
 */
export function initMetaPixel(): Promise<boolean> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      if (typeof window === 'undefined') return false;
      const allowed = await isMetaTrackingAllowed();
      if (!allowed) return false;

      const loaded = await injectLoader();
      const win = window as PixelWindow;
      if (!loaded || typeof win.fbq !== 'function') return false;
      win.fbq('init', META_PIXEL_ID);
      return true;
    } catch {
      return false;
    }
  })();

  return initPromise;
}

function newEventId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

/** Fires a standard pixel event. Never throws and is a no-op when blocked. */
export async function trackMetaEvent(
  eventName: string,
  params: Record<string, unknown> = {},
): Promise<void> {
  try {
    const ready = await initMetaPixel();
    if (!ready) return;
    const win = window as PixelWindow;
    if (typeof win.fbq !== 'function') return;
    win.fbq('track', eventName, params, { eventID: newEventId() });
  } catch {
    /* pixel failures must never affect the app */
  }
}
