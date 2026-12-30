# Corrigir a entrada de 21:18 presa em "Confirmando" e o desligamento do Real

## O que aconteceu (entrada "teste geral", Auto Roulette, 21:18)
- 21:18:57: a 1win aceitou a aposta de R$ 1,50 (3 fichas de R$ 0,50) na rodada 16900664910. Ela entrou na rodada certa.
- 21:19:30: a 1win mandou o resultado: **LOSS**, rodada 16900664910. Saldo confirmado depois: R$ 106,73.
- 21:19:32: o sistema tentou registrar o Loss e recusou. Por segurança, desligou o Real ("conciliação financeira pendente").
- Desde então a rotina automática tenta registrar essa entrada a cada rodada e falha sempre. Por isso o cartão continua em "Confirmando" há mais de 8 minutos.

## Por que falhou
Neste Loss a 1win mandou o resultado **sem o valor do prejuízo** (campo vazio) e sem o número sorteado. A regra que registra um "Loss sem número" exige esse valor. Como ele veio vazio, a entrada foi tratada como "prova incompleta". Nada foi apostado de novo e o saldo não foi alterado por nós. A aposta e o Loss são verdadeiros; o que travou foi só o registro.

## O que vou fazer
1. **Aceitar o Loss sem valor informado só com prova cruzada.** Quando a 1win confirmar Loss com esse mesmo identificador de aposta e rodada, e o valor vier vazio, o prejuízo será registrado como o total apostado (Loss = nada volta). Só vale se o saldo confirmado pela 1win bater: saldo antes − total apostado = saldo depois (tolerância de centavos). Se não bater, a entrada continua pendente para revisão, sem inventar nada.
2. **Fechar a entrada de 21:18** com essa mesma regra, se a conferência de saldo bater: Loss de R$ 1,50, saldo R$ 106,73. Assim o cartão sai de "Confirmando" e a trava da conta é liberada.
3. **Não desligar o Real nesse caso.** Resultado confirmado e saldo conferido não são mais motivo de desligamento. O Real continua desligando quando o resultado ou o saldo forem realmente incertos.
4. **Parar a repetição infinita.** Quando uma entrada falha na conciliação pelo mesmo motivo, a rotina registra o motivo uma vez e para de tentar a cada rodada. A entrada vai para o relatório como "revisão necessária".
5. **Cartão mais claro.** Quando a entrada estiver presa em conciliação, o cartão mostra "Resultado recebido da 1win; registro financeiro pendente" em vez de "Preparando entrada".

## Detalhes técnicos
- Evidência: sinal `09174877`, bet `30577251`, frame `betResult {ok:true, result:"loss", payout:null, crash:null, stake:0.5}`; `recover_iautobet_native_loss_without_number` retorna `evidence_missing` porque exige `payout` não nulo. Lock em `reconciliation_required`; `recover_iautobet_native_real_pending` falha a cada ingest.
- Migration: em `recover_iautobet_native_loss_without_number`, aceitar `payout` nulo apenas no frame e no gateway_result simultaneamente, usando `-total_stake`, validado contra o saldo confirmado imediatamente anterior (`balance_before`/`last_balance` antes do envio) e `newBalance`. Registrar `payout_source: 'derived_from_confirmed_loss_and_balance'` no detalhe.
- `execute-1win-bet`: não disparar safety stop quando o único motivo for esse caso e a conciliação tiver sucesso; manter para os demais.
- Recuperação: marcar tentativas falhas (`recovery_attempts`, `last_recovery_error`) e ignorar após falha determinística repetida.
- Sem apostas de teste; o Real será religado apenas por você.
