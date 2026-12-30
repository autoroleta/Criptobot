// Browser fingerprint used by the roulette trial anti-fraud guard.
// Combines stable device/browser traits so clearing storage does not reset the free trial.

const DEVICE_ID_KEY = 'roleta_device_id';

async function sha256(value: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    let h = 0;
    for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
    return `fb${Math.abs(h)}`;
  }
}


function webglSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'nogl';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return `${vendor}~${renderer}`;
  } catch {
    return 'nogl';
  }
}

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  // Mirror into cookie so clearing localStorage alone doesn't reset it
  try {
    const cookieMatch = document.cookie.match(/(?:^|;\s*)roleta_did=([^;]+)/);
    if (cookieMatch && cookieMatch[1] && cookieMatch[1] !== id) {
      id = cookieMatch[1];
      localStorage.setItem(DEVICE_ID_KEY, id);
    } else {
      document.cookie = `roleta_did=${id}; path=/; max-age=63072000; SameSite=Lax`;
    }
  } catch {
    /* ignore */
  }
  void mirrorToIdb(id);
  return id;
}

// ---- Espelho em IndexedDB: sobrevive à limpeza simples de localStorage/cookies ----
const IDB_NAME = 'roleta_identity';
const IDB_STORE = 'kv';

function openIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbGet(db: IDBDatabase, key: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as string) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorToIdb(id: string) {
  const db = await openIdb();
  if (!db) return;
  try {
    db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(id, DEVICE_ID_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Versão assíncrona: recupera o identificador também do IndexedDB.
 * Usar antes de qualquer checagem antifraude para que limpar o navegador
 * não gere um "aparelho novo".
 */
export async function ensureDeviceId(): Promise<string> {
  const current = getOrCreateDeviceId();
  const db = await openIdb();
  if (!db) return current;
  const stored = await idbGet(db, DEVICE_ID_KEY);
  if (stored && stored !== current) {
    localStorage.setItem(DEVICE_ID_KEY, stored);
    try {
      document.cookie = `roleta_did=${stored}; path=/; max-age=63072000; SameSite=Lax`;
    } catch {
      /* ignore */
    }
    return stored;
  }
  if (!stored) await mirrorToIdb(current);
  return current;
}


let cachedFingerprint: string | null = null;

export async function getFingerprint(): Promise<string> {
  if (cachedFingerprint) return cachedFingerprint;
  const nav = navigator as any;
  const parts = [
    // UA sem números de versão: atualizações do navegador não criam um "aparelho novo".
    navigator.userAgent.replace(/\d+(\.\d+)*/g, 'v'),
    (navigator.language || '').split('-')[0],
    // Resolução independente de orientação (o celular gira e não vira outro aparelho).
    `${Math.max(screen.width, screen.height)}x${Math.min(screen.width, screen.height)}x${screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone || String(new Date().getTimezoneOffset()),
    String(nav.hardwareConcurrency || 0),
    String(nav.deviceMemory || 0),
    String(nav.maxTouchPoints || 0),
    navigator.platform || '',

    // Canvas/WebGL variam entre sessões em vários navegadores (proteção antifingerprint),
    // o que fazia a impressão digital nunca se repetir. Usamos só o WebGL (mais estável)
    // e deixamos o canvas de fora.
    webglSignature(),
  ];
  cachedFingerprint = await sha256(parts.join('|'));
  return cachedFingerprint;
}
