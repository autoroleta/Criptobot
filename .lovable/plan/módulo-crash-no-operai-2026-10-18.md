# Módulo Crash no OperAI

## Objetivo
Criar uma seção **Crash** dentro do OperAI, paralela à Roleta, para Lucky Jet, Rocket Queen, Rocket X e Crash. Mesma lógica da Roleta (gale, ciclo, Stop Win/Loss, Aposta Direta, Lista de Horários, Agendamento, Demo/Real, auditoria, Telegram). Muda só o dado: velas (multiplicadores) em vez de números 0–36.

## O que o usuário verá
- No menu, um seletor **Roleta | Crash**. O Crash tem as mesmas abas: Operação, Estratégias, Histórico, Gestão.
- **Operação:** feed ao vivo das velas por jogo, entrada atual, status, banca e resultado da sessão.
- **Estratégias:**
  - Manual: montar uma sequência de faixas (ex.: Abaixo de 2x → Abaixo de 2x → 2x a 5x) e escolher o alvo de saída (multiplicador exato).
  - Lucky Jet: escolher slot 0, slot 1 ou os dois, cada um com seu próprio alvo de saída e stake cheio.
  - Sugestão automática: o usuário informa o alvo, e o sistema analisa as últimas 50 velas e sugere estratégias.
- **Faixas:** 4 fixas (Abaixo de 2x, 2x a 5x, 5x a 10x, Acima de 10x), só com números, sem cores. Mais faixas personalizadas criadas pelo usuário.
- **Gestão:** a mesma tela da Roleta, com Demo e Real separados.
- **Histórico:** operações com a vela real da rodada, o alvo, o resultado e o slot.

## Regras mantidas
- Real só registra WIN/LOSS com o `betResult` confirmado. Nada é inventado.
- Erros de execução não desligam o Real. Só Stop Win/Loss ou saldo insuficiente desligam.
- Demo simula usando as velas reais e não envia nada ao betsvc.
- Com dois slots, cada um conta como resultado independente para gale e stops.
- Trava por conta: uma operação por vez. Roleta e Crash dividem a mesma trava, porque a 1win mantém uma operação por conta.

## Fases (cada uma aprovada antes de ir para produção)
1. **Dados:** forwarder Crash e tabela de velas. Feed ao vivo visível no admin.
2. **Estratégias e Demo:** faixas, criação manual, sugestão automática, motor Demo, telas.
3. **Real:** envio via betsvc, liquidação, consentimento Real, auditoria, Telegram.
4. **Recursos de gestão:** Aposta Direta, Lista de Horários e Agendamento ligados ao Crash.

## Detalhes técnicos

### Banco (migrações novas, aditivas)
- `crash_resultados` (game, round_id, crash numeric, observed_at; único por game+round_id). Mesmo formato de entrega usado pela roleta.
- `iautobet_crash_ranges`: faixas personalizadas por usuário (min, max, label).
- Colunas novas em `iautobet_strategies`: `module` ('roleta'|'crash', padrão 'roleta'), `crash_game`, `crash_pattern` jsonb (sequência de faixas), `crash_slots` jsonb ([{slot, auto_cash_out}]).
- `iautobet_signal_queue` e as tabelas de execução e atividade ganham `module`, `slot_index` e `auto_cash_out`. Assim gale, ciclo, stops e auditoria são reaproveitados sem duplicar tabelas.
- Funções SQL novas: `evaluate_crash_patterns` (gatilho ao inserir vela, igual ao da roleta), `settle_crash_demo`, `suggest_crash_strategies(game, target)`. Todas com GRANT, RLS e checagens do servidor.
- Guardas existentes (consentimento Real, ativação, trava por conta, varredura de `connecting`) passam a valer também para `module='crash'`.

### Funções do servidor
- `supabase/functions/ingest-crash/index.ts`: recebe as velas do forwarder (HMAC, idempotente).
- `supabase/functions/execute-1win-crash-bet/index.ts`: envia `{game, stake, autoCashOut, slotIndex}` ao betsvc, aguarda ACK e `betResult` e grava o resultado na chegada. Mesmo padrão de HMAC por sinal e trava do `execute-1win-bet`. Este fica **intocado**.
- `supabase/functions/_shared/crashBets.ts`: validação de jogo, slot, alvo e faixas (compartilhado com o app).
- VPS: `operai-crash-forwarder`, novo, dedicado, lendo do catalogador existente. Vou entregar o script e a documentação em `docs/crash-forwarder.md`, porque roda fora do Lovable.

### App (arquivos novos)
- `src/lib/crashRanges.ts`, `src/lib/crashPatterns.ts` (casamento de padrão e backtest das últimas 50), `src/lib/crashSuggest.ts`
- `src/hooks/useCrashResults.ts`, `src/hooks/useCrashStrategies.ts`
- `src/pages/CrashModule.tsx` (rota `/autoroleta/crash`)
- `src/components/crash/CrashOverview.tsx`, `CrashFeed.tsx`, `CrashStrategies.tsx`, `CrashStrategyBuilder.tsx`, `CrashRangeEditor.tsx`, `CrashSlotPicker.tsx`, `CrashSuggestPanel.tsx`, `CrashHistory.tsx`
- Testes: `src/test/crashPatterns.test.ts`, `crashRanges.test.ts`, `crashSlots.test.ts` (slots independentes, stake cheio, alvos individuais)

### App (arquivos modificados)
- `src/App.tsx` (rota), `src/components/roleta/AutoRoletaShell.tsx` (seletor Roleta/Crash)
- `src/components/roleta/AutoRoletaManagement.tsx` e `src/lib/autoRoletaManagement.ts` (filtro por módulo, sem mudar o cálculo)
- `src/lib/realConsent.ts` e `RealConsentPanel.tsx` (incluir estratégias Crash no resumo do consentimento)
- `src/components/admin/AutoRoletaWagerAudit.tsx` e `RoletaUserPlays.tsx` (coluna de módulo, vela e slot)
- `supabase/functions/_shared/operaiKnowledge.ts` (seção Crash no Tutorial)
- `AGENTS.md` (regra do módulo Crash)

### Pontos que preciso confirmar com você antes da Fase 3
- O formato exato da mensagem do betsvc para crash (nome dos campos, nomes dos jogos, e se o `betResult` traz `crash` e `slotIndex`).
- Onde o catalogador guarda as velas hoje (tabela ou endpoint) para o forwarder ler.
- Valor mínimo e máximo de stake e de autoCashOut por jogo.
