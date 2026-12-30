/**
 * Guards de features restritas a um administrador específico.
 * O identificador NUNCA deve ser exibido na interface.
 */
const BACBO_LAB_OWNER_ID = '452c8924-93dd-4d44-a37c-1f8cbe5c341c';

export function canUseBacboLab(userId?: string | null): boolean {
  return typeof userId === 'string' && userId === BACBO_LAB_OWNER_ID;
}

/** AutoRoleta disponível para qualquer conta autenticada. */
export function canUseAutomato(userId?: string | null): boolean {
  return typeof userId === 'string' && userId.length > 0;
}
