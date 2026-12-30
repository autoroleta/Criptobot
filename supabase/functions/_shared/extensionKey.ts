import type { Db } from './iautobetCore.ts';
import { SIM_REAL_EMAIL, SIM_REAL_USER_ID } from './betService.ts';

export const EXTENSION_LABEL = 'iaroleta-1win';

// Recheck membership on every request, even for previously issued keys.
export async function canUseExtension(db: Db, userId: string): Promise<boolean> {
  if (userId === SIM_REAL_USER_ID) {
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error) throw new Error('auth_unavailable');
    if (data.user?.email?.trim().toLowerCase() === SIM_REAL_EMAIL) return true;
  }
  const { data, error } = await db.from('user_roles').select('user_id')
    .eq('user_id', userId).eq('role', 'influencer').maybeSingle();
  if (error) throw new Error('auth_unavailable');
  return data?.user_id === userId;
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function newExtensionKey() {
  return `iab_${hex(crypto.getRandomValues(new Uint8Array(32)))}`;
}

export async function extensionKeyHash(key: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return hex(new Uint8Array(digest));
}
