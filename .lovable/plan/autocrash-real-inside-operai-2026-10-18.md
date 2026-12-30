# AutoCrash Real inside OperAI

## Goal
Turn on Real betting in AutoCrash with the same protections the Roleta Real already has. The Demo keeps working exactly as it does today.

## What the user will see
- **Demo | Real switch** in the AutoCrash header. "Real · em breve" goes away. With Real on, the header shows an orange **REAL** badge and the real balance of the 1win account.
- **Real confirmation** before every activation: "Você está prestes a ativar o modo Real. As operações serão executadas com dinheiro real na sua conta 1win. Deseja continuar?" There is a box to tick ("Estou ciente") and two buttons, "Cancelar" and "Ativar modo Real". The acceptance is saved by the server along with the settings in use.
- **Gestão split in two:** the menu at the top right gets "Global — Demo" and "Global — Real". Stake, gale multiplier, max gales, simultaneous strategies, exit target and Stop Win/Loss are saved separately for each mode and never mix.
- **Real balance:** read from the 1win account and refreshed after each settled entry. In Real, "Editar saldo" and "Reiniciar banca" are hidden.
- **History:** Real entries carry a **REAL** badge, with a Todos | Demo | Real filter.
- **Strategies:** each strategy has separate Demo and Real switches. The automatic generator only turns strategies on for Real if automatic Real is allowed.
- **Admin:** the client's AutoCrash tab also shows Real entries and Real results.

## Safety rules (server-side, every one of them)
- A Real bet only goes out when all of these hold at once: Real is on, the bot is on, there is an active Real strategy, the 1win account is connected, and the account's real access is released.
- The account lock is shared with the Roleta, so only one operation runs per account at a time.
- Before each bet, the balance is checked on 1win. If there isn't enough for the bet plus the remaining gales, the entry is closed without being sent and Real is turned off.
- Each signal is claimed once, so there is never a repeated or untracked bet.
- A result is only recorded from the real 1win/betsvc result, matched by the order ID. Results are never inferred from the balance.
- The next gale only goes out after the previous result arrives. If the result doesn't arrive, the entry is kept on hold and is never resent.
- Stop Win/Loss and insufficient balance turn Real off. Execution errors do not; they only record the error.
- Real stays switched off and locked to everyone except datacompy71@gmail.com until the first real entries are approved in testing.

## Technical details
- New tables/columns: `iautobet_crash_real_operations` (order_id unique, stake, slot, target, provider result, payout, settled_at), mode on `iautobet_crash_wallets` and `iautobet_crash_autopilot` (separate Real rows), and `active_real` on `iautobet_crash_strategies`.
- `run_iautobet_crash_real` runs on the candle trigger. It reuses the Demo pattern logic, creates the Real signal and dispatches it with a per-signal HMAC.
- New edge function `execute-1win-crash-bet`: takes the account lock, checks the balance, sends `{id, email, game, stake, autoCashOut, slotIndex?}` to betsvc, waits for the ACK and the `betResult`, and settles. `execute-1win-bet` (Roleta) is not touched.
- Real consent: Crash config hash in `iautobet_real_consents`, required by the activation function.
- Tests: claim once, no duplicate sends, a gale only after the result, the balance check, and settlement by order ID.

## Needed before building
1. **How OperAI reaches betsvc:** the address, how it authenticates, and whether betsvc sends `betResult` back by webhook or by an open connection.
2. **`payout` in `betResult`:** whether it is the net profit (stake 1 at 2x → 1) or the total returned (→ 2).
3. **Real balance:** whether it comes from betsvc or from the 1win connection the Roleta already uses.

Without these three answers I can build the whole OperAI side, but bet sending stays blocked.
