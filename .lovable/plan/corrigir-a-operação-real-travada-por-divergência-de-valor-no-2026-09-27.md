# Corrigir a operação Real travada por divergência de valor no resultado

## Diagnóstico confirmado na conta informada

Às 12h35 de Brasília de 27/09, o sistema enviou uma entrada na **Immersive Roulette Deluxe** com duas apostas de R$ 1,00, uma na 1ª dúzia e outra na 3ª: **R$ 2,00 no total**. O serviço de apostas confirmou a entrada e, 52 segundos depois, devolveu um `betResult` correlacionado à mesma aposta e à rodada `17701809226`: **loss**, `stake: 1`, resultado líquido `payout: -2` e **sem número sorteado**. Uma consulta posterior confirmou saldo 1win de R$ 21,73.

O tratamento dos dados, não a espera pela rodada, é o bloqueio comprovado: a recuperação de perdas sem número exige que `stake` do resultado seja igual ao total das duas apostas e que `payout = -stake`. Aqui `stake = 1`, total enviado = 2 e `payout = -2`. Ela retorna `financial_evidence_mismatch` repetidamente; o registro continua como `settlement_pending`, não há lançamento financeiro para esta aposta, a estratégia continua em `entrada` e a trava da conta segue ativa. O log da recuperação registra **duas falhas por passagem**, mas não identifica os sinais afetados.

A resposta observada é compatível com `stake` representando o valor por posição, porém **isso ainda não comprova a semântica contratual** nem, por si só, a execução das duas posições. Não vamos simplesmente ignorar a comparação ou lançar a perda com base apenas no saldo.

## Plano de correção

1. **Confirmar o contrato de apostas múltiplas:** confrontar a resposta guardada, as duas posições enviadas e o registro de aceitação/detalhe disponível nos endpoints já documentados do serviço. Verificar se `stake` é por posição, por ficha ou total, e se o resultado líquido de R$ -2,00 comprova as duas posições; documentar a regra observada e os casos em que a confirmação permanece insuficiente. Não reenviar a aposta nem tocar na VPS.
2. **Corrigir a validação financeira no servidor:** manter a checagem de ID da aposta, rodada, resultado, posições, quantidades e valores enviados. Para perdas sem número em apostas múltiplas, validar o significado comprovado de `stake` em conjunto com o total das posições e o resultado líquido da 1win; rejeitar combinações contraditórias. Aplicar a mesma regra consistente às outras rotas de liquidação/recuperação que usam `stake`, inclusive vitória e resultado com número, sem enfraquecer a idempotência.
3. **Conciliar somente esta operação depois da validação:** usar a evidência já persistida e o saldo confirmado para concluir a perda uma única vez, sem inventar número sorteado e sem enviar nova aposta. Verificar registro, estratégia, próximos estágios permitidos, limites de Stop, relatório e liberação da trava em uma única sequência segura. Se a confirmação independente das duas posições não estiver disponível, deixar o lançamento financeiro pendente e expor exatamente essa razão, sem fabricar liquidação.
4. **Evitar recorrência silenciosa:** registrar por sinal a causa concreta de cada recusa de recuperação e mostrar a pendência à administração; impedir repetição ruidosa da mesma falha sem apagar o alerta. Testar apostas de uma e várias posições, perda sem número, vitória, valor por posição versus total, resposta contraditória, repetição de recuperação e falhas transitórias, com respostas simuladas e sem aposta real. Preservar o modo Demo.

## Detalhes técnicos

O caso está no sinal `4994e9c5-ff75-4c7f-b43f-13786970ebe2`, operação `01d68e42-4d8e-476e-9bec-5169ec717d25` e aposta `00cd356a-8f8d-48c7-a509-01f30b5ea1bc`. A condição que falha está em `recover_iautobet_native_loss_without_number`; `recover_iautobet_native_real_bet` desvia para ela quando o `betResult` é `loss` sem `crash`. O serviço enviou `chipValue: 1` e duas `legs` com uma ficha cada. A recuperação automática é chamada por `ingest-roleta`, mas repete a mesma recusa determinística. Nenhuma alteração de saldo da 1win ou aposta de teste faz parte deste plano.
