// Native PostgreSQL integration test. Start the disposable local instance first.
// DEMO_WALLET_TEST_SOCKET=/tmp/demo-wallet-pg/socket bunx vitest run src/test/demoWalletBatches.test.ts --maxWorkers=1
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const socket = process.env.DEMO_WALLET_TEST_SOCKET;
const suite = socket ? describe : describe.skip;
const user = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const originalBalance = 1000;
const fixtureTime = '2026-01-01T00:00:00Z';
const candidate = readFileSync('drizzle/migrations/0328_demo_wallet_sync_ready_live_strategies.sql', 'utf8');
const baseline = candidate.replace(" AND lifecycle='active' AND ready=true", '');
const db = postgres({ host: socket ?? '/tmp/demo-wallet-pg/socket', port: 55434, username: 'lovable', database: 'postgres', ssl: false, max: 3, onnotice: () => {} });

suite('Demo wallet: native PostgreSQL batch settlement', () => {
  beforeAll(async () => {
    // This database is a dedicated local fixture, never the app database.
    if (!socket?.startsWith('/tmp/')) throw new Error('Use a disposable local PostgreSQL socket under /tmp');
    await db.unsafe('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await db.unsafe(`
      CREATE TABLE public.iautobet_demo_wallets(user_id uuid PRIMARY KEY, current_balance numeric DEFAULT 1000, session_profit numeric DEFAULT 0, updated_at timestamptz DEFAULT now());
      CREATE TABLE public.iautobet_strategies(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid, mode text, lifecycle text, ready boolean, active boolean, current_balance numeric, updated_at timestamptz);
      CREATE INDEX live_strategies ON public.iautobet_strategies(user_id,mode,updated_at DESC) WHERE lifecycle='active';
      CREATE TABLE public.iautobet_strategy_executions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid, mode text, result text, stake numeric, profit numeric, balance_before numeric, balance_after numeric, result_id bigint UNIQUE);
      CREATE TABLE public.roleta_resultados(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid, mode text, numero int, occurred_at timestamptz, created_at timestamptz DEFAULT now());
      CREATE TABLE public.test_strategy_updates(strategy_id bigint);
      CREATE FUNCTION public.test_audit_strategy_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.test_strategy_updates VALUES(NEW.id); RETURN NEW; END $$;
      CREATE TRIGGER test_audit AFTER UPDATE ON public.iautobet_strategies FOR EACH ROW EXECUTE FUNCTION public.test_audit_strategy_update();
      -- Fixture adapter: a R$2 straight comparison win/loss on black number 2 vs red 1.
      -- All wallet processing below uses the exact proposed production function.
      CREATE FUNCTION public.test_feed_settle() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
        INSERT INTO public.iautobet_strategy_executions(user_id,mode,result,stake,profit,result_id)
        VALUES(NEW.user_id,NEW.mode,CASE WHEN NEW.numero=2 THEN 'green' ELSE 'red' END,2,CASE WHEN NEW.numero=2 THEN 2 ELSE -2 END,NEW.id);
        RETURN NEW;
      END $$;
      CREATE TRIGGER test_feed AFTER INSERT ON public.roleta_resultados FOR EACH ROW EXECUTE FUNCTION public.test_feed_settle();
      CREATE FUNCTION public.test_serialize_feed() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_advisory_xact_lock(1); RETURN NULL; END $$;
      CREATE TRIGGER test_serialize BEFORE INSERT ON public.roleta_resultados FOR EACH STATEMENT EXECUTE FUNCTION public.test_serialize_feed();
    `);
    await db.unsafe(candidate);
    await db.unsafe(`CREATE TRIGGER test_wallet BEFORE INSERT ON public.iautobet_strategy_executions FOR EACH ROW EXECUTE FUNCTION public.apply_iautobet_demo_wallet()`);
  });
  afterAll(async () => { await db.end(); });

  async function reset() {
    await db.unsafe(`TRUNCATE public.roleta_resultados,public.iautobet_strategy_executions,public.iautobet_strategies,public.iautobet_demo_wallets,public.test_strategy_updates RESTART IDENTITY`);
    await db.unsafe(`INSERT INTO public.iautobet_strategies(user_id,mode,lifecycle,ready,active,current_balance,updated_at)
      SELECT '${user}','demo',CASE WHEN i<=5442 THEN 'retired' ELSE 'active' END,i>5961,i>5961,1000,'${fixtureTime}' FROM generate_series(1,5981) i;
      INSERT INTO public.iautobet_strategies(user_id,mode,lifecycle,ready,active,current_balance,updated_at) VALUES
      ('${user}','demo','active',true,false,1000,'${fixtureTime}'),
      ('${user}','real','active',true,true,1000,'${fixtureTime}'),
      ('${other}','demo','active',true,true,1000,'${fixtureTime}');
      INSERT INTO public.iautobet_demo_wallets(user_id) VALUES('${user}'),('${other}');
      ANALYZE public.iautobet_strategies; SET statement_timeout='8s';
    `);
  }

  async function feed(n: number, numero = 2) {
    await db.unsafe(`INSERT INTO public.roleta_resultados(user_id,mode,numero,occurred_at)
      SELECT '${user}','demo',${numero},clock_timestamp()-interval '18 minutes 20 seconds' FROM generate_series(1,${n})`);
  }

  for (const n of [1, 5, 25]) {
    it(`batch ${n}: all 20 active-ready plus paused-ready receive exact balance; retired, unready, Real and other user do not`, async () => {
      await reset();
      await db.unsafe(candidate);
      const start = performance.now();
      await feed(n);
      const elapsed = performance.now() - start;
      const [wallet] = await db`SELECT current_balance::float8 AS balance,session_profit::float8 AS profit FROM public.iautobet_demo_wallets WHERE user_id=${user}`;
      expect(wallet).toEqual({ balance: originalBalance + 2 * n, profit: 2 * n });
      const mirrors = await db`SELECT current_balance::float8 AS balance FROM public.iautobet_strategies WHERE user_id=${user} AND mode='demo' AND lifecycle='active' AND ready`;
      expect(mirrors).toHaveLength(21);
      expect(mirrors.every(r => r.balance === originalBalance + 2 * n)).toBe(true);
      const [excluded] = await db`SELECT count(*)::int AS changed FROM public.iautobet_strategies WHERE NOT(user_id=${user} AND mode='demo' AND lifecycle='active' AND ready) AND (current_balance<>1000 OR updated_at<>${fixtureTime}::timestamptz)`;
      expect(excluded.changed).toBe(0);
      const ledger = await db`SELECT balance_before::float8 AS before,balance_after::float8 AS after FROM public.iautobet_strategy_executions ORDER BY id`;
      expect(ledger).toHaveLength(n);
      ledger.forEach((r, i) => expect(r).toEqual({ before: originalBalance + 2 * i, after: originalBalance + 2 * (i + 1) }));
      const [writes] = await db`SELECT count(*)::int AS n FROM public.test_strategy_updates`;
      expect(writes.n).toBe(21 * n);
      console.log(JSON.stringify({ variant: 'fixed', batch: n, milliseconds: Math.round(elapsed * 100) / 100, strategyUpdates: writes.n }));
    });

    it(`baseline batch ${n}: reproduces full-account rewrite for comparison`, async () => {
      await reset();
      await db.unsafe(baseline);
      const start = performance.now();
      await feed(n);
      const elapsed = performance.now() - start;
      const [writes] = await db`SELECT count(*)::int AS n FROM public.test_strategy_updates`;
      expect(writes.n).toBe(5982 * n);
      console.log(JSON.stringify({ variant: 'baseline', batch: n, milliseconds: Math.round(elapsed * 100) / 100, strategyUpdates: writes.n }));
    });
  }

  it('loss preserves exact wallet/execution debit and updates paused-ready strategies too', async () => {
    await reset(); await db.unsafe(candidate); await feed(5, 1);
    const [wallet] = await db`SELECT current_balance::float8 AS balance,session_profit::float8 AS profit FROM public.iautobet_demo_wallets WHERE user_id=${user}`;
    expect(wallet).toEqual({ balance: 990, profit: -10 });
    const ledger = await db`SELECT balance_before::float8 AS before,balance_after::float8 AS after FROM public.iautobet_strategy_executions ORDER BY id`;
    ledger.forEach((r, i) => expect(r).toEqual({ before: 1000 - 2 * i, after: 998 - 2 * i }));
  });

  it('insufficient-balance loss rolls back feed, wallet and all mirrors', async () => {
    await reset(); await db.unsafe(candidate);
    await expect(db.unsafe(`INSERT INTO public.iautobet_strategy_executions(user_id,mode,result,stake,profit) VALUES('${user}','demo','red',1001,-1001)`)).rejects.toThrow('saldo_demo_insuficiente');
    const [wallet] = await db`SELECT current_balance::float8 AS balance FROM public.iautobet_demo_wallets WHERE user_id=${user}`;
    expect(wallet.balance).toBe(1000);
    expect(await db`SELECT id FROM public.iautobet_strategy_executions`).toHaveLength(0);
    expect(await db`SELECT strategy_id FROM public.test_strategy_updates`).toHaveLength(0);
  });

  it('Real and nonfinancial outcomes never change Demo wallet', async () => {
    await reset(); await db.unsafe(candidate);
    await db.unsafe(`INSERT INTO public.iautobet_strategy_executions(user_id,mode,result,stake,profit) VALUES('${user}','real','green',2,2),('${user}','demo','recusada',2,2)`);
    const [wallet] = await db`SELECT current_balance::float8 AS balance,session_profit::float8 AS profit FROM public.iautobet_demo_wallets WHERE user_id=${user}`;
    expect(wallet).toEqual({ balance: 1000, profit: 0 });
    expect(await db`SELECT strategy_id FROM public.test_strategy_updates`).toHaveLength(0);
  });

  it('simultaneous batches of 1, 5 and 25 keep a single ordered wallet ledger', async () => {
    await reset(); await db.unsafe(candidate);
    await Promise.all([feed(1), feed(5), feed(25)]);
    const [wallet] = await db`SELECT current_balance::float8 AS balance,session_profit::float8 AS profit FROM public.iautobet_demo_wallets WHERE user_id=${user}`;
    expect(wallet).toEqual({ balance: 1062, profit: 62 });
    const ledger = await db`SELECT balance_before::float8 AS before,balance_after::float8 AS after FROM public.iautobet_strategy_executions ORDER BY id`;
    expect(ledger).toHaveLength(31);
    ledger.forEach((r, i) => expect(r).toEqual({ before: 1000 + 2 * i, after: 1002 + 2 * i }));
  });
});