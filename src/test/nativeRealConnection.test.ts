import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const edge = readFileSync(`${process.cwd()}/supabase/functions/iautobet-native-connect/index.ts`, 'utf8');
const ui = readFileSync(`${process.cwd()}/src/components/roleta/AutoRoletaRealConnection.tsx`, 'utf8');
const execution = readFileSync(`${process.cwd()}/supabase/functions/execute-1win-bet/index.ts`, 'utf8');

describe('native Real connection fails closed with actionable diagnostics', () => {
  it('distinguishes login transport, login rejection, and balance transport', () => {
    expect(edge).toContain("? 'login_timeout' : 'login_service_unavailable'");
    expect(edge).toContain("error: 'login_failed'");
    expect(edge).toContain("error: 'balance_service_unavailable'");
    expect(edge).toContain("login.searchParams.set('async', 'true')");
    expect(edge).toContain("loginBody?.async !== true");
    expect(edge).toContain("input?.action === 'poll'");
    expect(edge).toContain('verifiedJob(apiKey, user.id, input)');
    expect(edge).toContain('AbortSignal.timeout(10_000)');
    expect(edge).not.toContain("error: 'connection_unavailable'");
    expect(edge).toContain('balanceBody?.ok !== true');
    expect(edge).toContain('Number.isFinite(rawBalance)');
    expect(edge).toContain('Math.round(rawBalance * 100) / 100');
    expect(edge).not.toContain('rawBalance / 100');
  });

  it('reads structured failure responses instead of hiding non-2xx details', () => {
    expect(ui).toContain('requestError?.context instanceof Response');
    expect(ui).toContain('requestError.context.json()');
    expect(ui).toContain('messages[body?.error]');
    expect(ui).toContain('login_timeout:');
    expect(ui).toContain("action: 'poll'");
  });

  it('treats the service balance as decimal currency units in connection', () => {
    expect(edge).toContain('Math.round(rawBalance * 100) / 100');
    expect(edge).not.toContain('rawBalance / 100');
    expect(edge).toContain('Number.isFinite(rawBalance)');
    expect(edge).toContain('balanceBody?.ok !== true');
  });

  it('retains login and refreshes balance at activation and before native execution', () => {
    const activation = readFileSync(`${process.cwd()}/drizzle/migrations/0105_real_activation_uses_confirmed_balance_without_two_minute_login_expiry.sql`, 'utf8');
    expect(ui).toContain("body: { action: 'balance' }");
    expect(ui).not.toContain('Date.now() - Date.parse(status.balanceConfirmedAt)');
    expect(edge).toContain("input?.action === 'balance'");
    expect(edge).toContain(".eq('user_id', user.id).eq('house', '1win')");
    expect(activation).toContain("balance_confirmed_at >= now()-interval '2 minutes'");
    expect(execution).not.toContain('Date.now() - Date.parse(account.data.balance_confirmed_at) >');
    expect(execution).toContain('resolveBetService(userId');
    expect(execution).toContain('balance_confirmed_at: checkedAt');
  });
  it('shows the user an unresolved account lock without exposing wager identifiers', () => {
    expect(edge).toContain(".from('iautobet_native_execution_locks').select('phase,created_at')");
    expect(edge).toContain('reconciliationRequired:');
    expect(ui).toContain('Novas entradas estão bloqueadas até conciliar o resultado');
    expect(ui).toContain('o saldo não identifica sozinho a rodada');
    expect(edge).toContain("input?.action === 'recheck'");
    expect(edge).toContain("db.rpc('recover_iautobet_native_real_bet'");
    expect(ui).toContain('Reconsultar operação');
    expect(ui).not.toContain("action: 'execute-1win-bet'");
  });
});