import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync('drizzle/migrations/0327_demo_operation_wait_uses_system_clock.sql', 'utf8');
const simReconciler = readFileSync('supabase/functions/iautobet-sim-reconcile/index.ts', 'utf8');
const simTiming = readFileSync('supabase/functions/iautobet-sim-reconcile/reconcile.ts', 'utf8');

describe('relogio de espera das operacoes', () => {
  it('abre a espera Demo com o relogio do sistema, nao com o resultado atrasado', () => {
    expect(migration).toContain("v_old text := 'updated_at=coalesce(NEW.occurred_at,NEW.created_at)'");
    expect(migration).toContain("v_new text := 'updated_at=clock_timestamp()'");
    expect(migration).toContain('v_def := replace(v_def, v_old, v_new)');
  });

  it('testa sinal com 11 minutos de atraso e liquidacao pelo numero real 2', () => {
    expect(migration).toContain("v_started - interval '11 minutes'");
    expect(migration).toContain("v_started - interval '10 minutes'");
    expect(migration).toContain("hit_number = 2 AND result = 'green' AND stake = 2 AND profit = 2");
  });

  it('mantem a expiracao quando a espera real passa de 3 minutos', () => {
    expect(migration).toContain("updated_at = clock_timestamp() - interval '4 minutes'");
    expect(migration).toContain("meta->>'reason' = 'table_timeout'");
  });

  it('usa dados temporarios desfeitos e falha a aplicacao se o teste falhar', () => {
    expect(migration).toContain("v_user uuid := '01fdc94e-749a-49aa-b5b5-c8c3047e078b'");
    expect(migration).toContain("RAISE EXCEPTION 'ROLLBACK_TEST_PASS'");
    expect(migration).toContain('IF SQLERRM <> \'ROLLBACK_TEST_PASS\' THEN');
  });

  it('mantem o Simulado medindo desde a criacao da aposta e pela chegada do resultado', () => {
    expect(simTiming).toContain('export const STALE_MS = 3 * 60_000');
    expect(simReconciler).toContain(".lt('created_at', cutoff)");
    expect(simReconciler).toContain(".gt('created_at', b.created_at)");
    expect(simReconciler).not.toContain('occurred_at');
  });
});
