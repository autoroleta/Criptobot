# Masaniello Management as a Separate Tab

## What the user will see
- A new **Masaniello** tab next to Gestão and Condição de Entrada, one per mode (Demo and Real).
- A clear notice at the top: **"Gerenciamento Masaniello ativo — sobrepõe todos os outros gerenciamentos configurados."**
- Everything is configured on that one screen:
  - Available balance for the operation (Masaniello bank) and target profit (stop win)
  - Stop loss (maximum loss allowed)
  - Total operations and target wins
  - Number of gales and gale multiplier
  - Number of cycles
  - Minimum and maximum stake, optional manual payout
- While it is on, the Gestão tab, the per-strategy managements and the Condição de Entrada value options show "Substituído pelo Masaniello" and cannot change bet amounts.
- Masaniello is always **global**: one plan for all of the user's strategies in that mode.
- When switched off, the bot for that mode turns off for safety and the user sees: **"Masaniello desativado. O sistema foi desligado por segurança — confira sua gestão manual antes de ligar novamente."**
- The Masaniello option is removed from Condição de Entrada; the series history moves to the new tab.

## Rules
- Priority: Masaniello active > individual management > global management > current behavior.
- Each operation's entry amount comes from Masaniello; gales use the gale count and multiplier set in the tab; cycles use the cycle count set in the tab.
- The result counts once per operation (GREEN or LOSS COMPLETO), as it does today.
- Stop win / stop loss from the tab end the plan and turn the bot off for that mode.
- If the plan is paused, completed, infeasible or has no payout, new entries are blocked (no invented amounts).
- **Real**: the bet amount sent to 1win comes from the same server calculation; all existing checks stay (1win balance, consent, account lock, stops). Real consent must be accepted again when Masaniello is turned on or its settings change, because the consent covers the exact parameters in use.
- Existing per-strategy Masaniello plans are deleted (user's choice).

## Rollout
1. Demo first: wire the tab, priority and settings; test a full Demo series.
2. Then Real, with the same server-side calculation and consent; no Real bet will be placed by me during testing.
3. No publishing without your approval.

## Technical details
- Migration: add `gale_count`, `gale_multiplier`, `cycle_count`, `stop_win`, `stop_loss`, `enabled` to `iautobet_masaniello_global_plans`; delete rows in `iautobet_masaniello_plans` (with approval).
- `iautobet_effective_management_config`: when an enabled global Masaniello plan exists for user+mode, return its gales/cycles/stops, overriding individual and global management.
- Demo: existing `iautobet_masaniello_entry_chip` uses the global plan only.
- Real: call the Masaniello stake inside the server-side stage chip calculation used by `execute-1win-bet`; settle via `iautobet_masaniello_settle_operation` on the Real settlement paths.
- Disabling: RPC turns Masaniello off and calls `set_iautobet_bot_enabled(false)` for that mode.
- Include Masaniello settings in the Real consent snapshot hash.
- UI: new `MasanielloTab.tsx` reusing `MasanielloCard`/`MasanielloHistory`; Gestão and Condição de Entrada show a locked state.
- Update AGENTS.md rules for Masaniello priority and Real wiring.
