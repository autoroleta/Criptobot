import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import {
  CONSENT_FAILED_MESSAGE, canConfirmConsent, confirmConsentThenActivate, consentConfigRows, snapshotHasSecrets,
} from '@/lib/realConsent';

const preview = {
  config: { management_mode: 'fixed_multiplier', stake: 0.5, gale_count: 3, gale_multiplier: 2, cycle_count: 1, cycle_multiplier: 3, cycle_scope: 'global', zero_protection: true, zero_stake: 0.1, zero_gale_multiplier: 2, zero_cycle_multiplier: 2, stop_win: 10, stop_loss: 0, direct_enabled: false },
  strategies: { strategies: [{ id: 's1', name: 'Dúzias', table_names: ['Immersive'] }], generators: [] },
  account: { provider: '1win', login_masked: 'fa•••@x.com' }, balance: { balance: 42.6 }, hash: 'abc',
};
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(async () => ({ data: preview, error: null })) } }));
import { RealConsentPanel } from '@/components/roleta/RealConsentPanel';

const rows = (c: Record<string, unknown>) => Object.fromEntries(consentConfigRows(c).map((r) => [r.label, r.value]));

describe('aceite do Sistema Real', () => {
  it('botão "Confirmar e ligar" desabilitado sem checkbox', async () => {
    render(<RealConsentPanel busy={false} activating={false} onActivate={async () => {}} onCancel={() => {}} />);
    const button = await screen.findByRole('button', { name: 'Confirmar e ligar' });
    await screen.findByText('Dúzias');
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(button).toBeEnabled());
    expect(canConfirmConsent(false, false, { config: {}, hash: 'x' })).toBe(false);
  });

  it('fixed_multiplier mostra multiplicadores, ciclos e escopo', () => {
    const r = rows(preview.config);
    expect(r['Modo de gestão']).toBe('Multiplicador Fixo');
    expect(r['Multiplicador do gale']).toBe('×2');
    expect(r['Quantidade de ciclos']).toBe('1');
    expect(r['Escopo dos ciclos']).toBe('Global');
    expect(r['Multiplicador do ciclo']).toBe('×3');
  });

  it('real_loss_recovery mostra meta e não mostra multiplicador como controlador', () => {
    const r = rows({ ...preview.config, management_mode: 'real_loss_recovery', recovery_target_profit: 1 });
    expect(r['Modo de gestão']).toBe('Recuperação por Prejuízo Real');
    expect(r['Próximas fichas']).toBe('Calculadas automaticamente pelo prejuízo real');
    expect(r['Meta de lucro por ciclo']).toContain('1,00');
    expect(r['Multiplicador do gale']).toBeUndefined();
    expect(r['Multiplicador do ciclo']).toBeUndefined();
  });

  it('sem ciclos não mostra escopo; proteção zero ligada/desligada', () => {
    expect(rows({ cycle_count: 0 })['Escopo dos ciclos']).toBeUndefined();
    expect(rows(preview.config)['Proteção no zero']).toBe('Ligada');
    expect(rows(preview.config)['Ficha no zero']).toContain('0,10');
    expect(rows({ zero_protection: false })['Ficha no zero']).toBeUndefined();
  });

  it('grava o aceite antes de ligar', async () => {
    const order: string[] = [];
    const res = await confirmConsentThenActivate({ hash: 'h', record: async () => { order.push('record'); return { ok: true }; }, activate: async () => { order.push('activate'); } });
    expect(res.ok).toBe(true);
    expect(order).toEqual(['record', 'activate']);
  });

  it('se gravar falhar, o Real não liga', async () => {
    const activate = vi.fn(async () => {});
    const res = await confirmConsentThenActivate({ hash: 'h', record: async () => { throw new Error('x'); }, activate });
    expect(activate).not.toHaveBeenCalled();
    expect(res).toEqual({ ok: false, message: CONSENT_FAILED_MESSAGE });
  });

  it('nenhum token/senha no snapshot exibido', () => {
    expect(snapshotHasSecrets(preview)).toBe(false);
    expect(snapshotHasSecrets({ account: { password_cipher: 'x' } })).toBe(true);
  });

  it('aceite aparece na auditoria do cliente e o erro do servidor é explicado', () => {
    expect(readFileSync('src/components/admin/RoletaUserPlays.tsx', 'utf8')).toContain('<RealConsentAudit');
    expect(readFileSync('src/lib/realModeErrors.ts', 'utf8')).toContain('real_consent_required');
  });
});
