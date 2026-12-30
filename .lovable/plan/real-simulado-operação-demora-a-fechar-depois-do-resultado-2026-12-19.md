# Real Simulado: operação demora a fechar depois do resultado

## O que foi confirmado (leitura do código e dos dados de hoje)

A causa descrita no pedido não se confirma. A evidência já chega completa e o finalizador a aceita.

- O executor (`execute-1win-bet`) não usa o frame do simulador como `gateway_result`. Ele mesmo monta o registro com `provider`, `betId`, `result`, `roundId`, `crash`, `payout`, `stake`, `resultAt` (horário em que recebeu o frame), `response` (todos os frames recebidos, incluindo o `betResult`) e `newBalance` (lido do `/balance` do simulador logo após o resultado). Isso vale igual para simulado e 1win.
- Nas apostas simuladas de hoje, os passos gravados mostram `bet_result_received`, depois `balance_updated` cerca de 1 s depois, e a liquidação pelo próprio finalizador (`recover_iautobet_native_real_bet` → `settle_iautobet_native_real_bet`). Nenhuma recusa por `evidence_missing`, `result_or_balance_unconfirmed` ou `result_evidence_mismatch`.
- O atraso está na gravação da liquidação no banco:
  - Exemplo de vitória (01:55 UTC): resultado 01:55:56, saldo 01:55:57, liquidação concluída 01:56:21. A chamada foi aceita, mas levou 24 s.
  - Exemplo de derrota (gale4, 01:42 UTC): a chamada estourou o tempo, o executor registrou `settlement_reconciliation_required` 52 s depois, e a varredura (que só pega resultados com mais de 45 s) fechou a operação 1 min 40 s após o resultado.
- Não é exclusivo do simulado. Nos últimos 3 dias, tempo entre resultado e fechamento:

```text
conta                           apostas  mediana  90%     máximo
simulado, 883 estratégias Real   1151    6,5 s    38,3 s  132,5 s  (84 acima de 45 s)
1win real                         245    4,7 s    28,2 s  109,1 s  (11 acima de 45 s)
simulado, 245 estratégias Real     24    2,5 s     3,6 s    5,4 s
```

- `recuperacao_atualizada` / `recuperacao_parcial` não são um caminho de liquidação. São os avisos do gerenciamento de recuperação de prejuízo ("Prejuízo real atualizado, dividido em N parcelas"), gravados pela liquidação normal.
- Dupla contabilização: não existe hoje. `sim_real_settle_bet` só altera a carteira simulada e a aposta simulada. O finalizador altera só a estratégia da aposta, o estado dela e o saldo da conta, uma vez por `betId` (uma segunda chamada devolve `duplicate`).

## Consequência para o pedido

Acrescentar `newBalance`, `resultAt` e `response[]` ao frame do simulador não mudaria nada: o executor não lê esses campos do frame e o registro final já os tem. Recomendo não fazer essa alteração.

## Plano proposto

1. Medir onde o tempo é gasto dentro da liquidação na conta pesada (a de 883 estratégias Real): cronometrar cada etapa do finalizador sobre um sinal recente, numa transação desfeita ao final, sem gravar nada. Ainda não está confirmado qual etapa é a lenta. Suspeitas a medir:
   - a avaliação de limites do bot (`evaluate_iautobet_bot_limits`), que olha as estratégias da conta;
   - os gatilhos disparados a cada execução e a cada atividade gravada;
   - a espera pela trava da conta enquanto o lote do feed processa;
   - a carga geral do banco: a rotina `close_superseded_iautobet_real_timelines` roda a cada resultado de roleta e responde por cerca de 94% das leituras de disco (achado de ontem, ainda sem correção).
2. Corrigir a etapa que a medição apontar, mantendo exatamente as mesmas regras e valores (só velocidade). Nova migração com `CREATE OR REPLACE` a partir da definição atual do banco.
3. Corrigir a rotina `close_superseded_iautobet_real_timelines` para ler só operações recentes ainda abertas, em vez de todo o histórico Real, se a medição mostrar que a carga do banco pesa na liquidação.
4. Só se, depois disso, ainda houver estouros de tempo: reduzir a espera de 45 s da varredura para resultados que já têm saldo confirmado gravado. Isso mexe na regra de proteção anotada no projeto, então fica como decisão sua.
5. Teste na conta com Real Simulado ligado: fazer uma entrada e conferir que o fechamento ocorre em poucos segundos após o resultado, sem aviso `settlement_reconciliation_required`, com execução green/red gravada uma única vez e saldo simulado alterado uma única vez. Repetir a consulta de tempos acima para comparar antes e depois.

## Ponto que precisa da sua autorização

O finalizador e a rotina de limpeza são os mesmos usados pela 1win real; não existe versão separada para o simulado. Os passos 2 e 3 não mudam nenhuma regra nem valor, mas alteram funções compartilhadas com a produção. Sem essa autorização, não há como acelerar o fechamento do simulado, porque o atraso está nessas funções.

## Não verificado

- O texto exato que o card mostra durante a espera ("preparando entrada" / "Confirmando") não foi conferido na tela; a análise foi feita pelos registros do banco.
- Os logs do executor dessas apostas não estavam mais disponíveis; os tempos vêm dos passos gravados em `iautobet_native_bet_steps` e da fila de sinais.

## Detalhes técnicos

- Executor: `supabase/functions/execute-1win-bet/index.ts`, montagem do `gateway_result` nos estados `result_received` e `settlement_pending`; saldo pós-resultado via `service.balanceUrl`, que no simulado aponta para `iautobet-sim-betsvc/balance`.
- Repetição da liquidação: `settlementRetry.ts` tenta mais 2 vezes só em estouro de tempo; depois fica para `recover_iautobet_native_real_pending` (chamada pelo `ingest-roleta`), que ignora resultados com menos de 45 s.
- Estatística do banco: chamadas de liquidação por sinal com média de 1,56 s e máximo de 7,99 s (limite de tempo da chamada).
- Arquivos previstos: uma ou duas migrações em `drizzle/migrations`. Nenhuma mudança em `simBet.ts`, `iautobet-sim-betsvc`, executor ou tela.
