import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const migration = readFileSync('drizzle/migrations/0113_separate_linked_real_management_from_demo.sql', 'utf8');
const defaults = readFileSync('drizzle/migrations/0114_default_linked_real_management_without_demo_fallback.sql', 'utf8');
const resolver = readFileSync('drizzle/migrations/0115_resolve_mode_specific_management_with_cycle_scope.sql', 'utf8');

describe('linked Real management isolation', () => {
  it('creates Real mirrors with Real global settings and keeps existing Real overrides untouched', () => {
    expect(migration).toContain("public.iautobet_global_management_config(d.user_id,'real')");
    expect(migration).toContain("v_real_config,'global'");
    expect(migration).not.toContain('config=v_real_config');
    expect(migration).not.toContain('config=d.config');
    expect(defaults).toContain("'real''), jsonb_build_object(''stake'',1");
  });

  it('does not resynchronize a wager when only Demo financial values change', () => {
    expect(migration).toContain('NEW.reading_items IS DISTINCT FROM OLD.reading_items');
    expect(migration).toContain('NEW.bet_items IS DISTINCT FROM OLD.bet_items');
    expect(migration).not.toContain('NEW.config IS DISTINCT FROM OLD.config');
    expect(migration).toContain('gateway_request_id IS NOT NULL AND result_id IS NULL');
  });

  it('resolves global management and cycle scope only for the requested mode', () => {
    expect(resolver).toContain('public.iautobet_global_management_config(p_user_id,p_mode)');
    expect(resolver).toContain("IF p_mode NOT IN ('demo','real')");
  });
});