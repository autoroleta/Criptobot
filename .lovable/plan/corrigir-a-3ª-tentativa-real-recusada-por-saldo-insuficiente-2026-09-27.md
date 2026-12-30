# Corrigir a 3ª tentativa Real recusada por saldo insuficiente

## Diagnóstico confirmado

Na conta usada no teste anterior, a operação `1a2e785d-72cf-4ea7-a1ed-083aab3d1dcb` perdeu R$ 2,00 na entrada e R$ 6,00 no Gale 1. O sistema preparou o Gale 2 (3ª tentativa) com duas fichas de R$ 9,00, total de R$ 18,00, mas o saldo confirmado pela 1win era R$ 17,73. O despacho respondeu `insufficient_balance` (409) repetidamente; nenhuma aposta desta 3ª tentativa foi enviada. Após três minutos, a rotina de recuperação marcou o sinal `failed/confirmation_timeout`, limpou a etapa pendente e registrou “Operação cancelada: nenhuma entrada foi enviada ao provedor”. O robô Real continuou ligado. Portanto, este caso não é falta de `betResult` nem divergência na liquidação: a tentativa foi preparada com valor acima da banca disponível, e a recusa ficou parecendo uma operação travada até expirar.

## Resultado esperado

- Se a banca 1win confirmada não cobrir a próxima tentativa, não enviar aposta nem insistir no mesmo sinal; mostrar imediatamente “Saldo insuficiente para a próxima tentativa” com valor necessário e saldo confirmado.
- Encerrar somente a tentativa não enviada, preservando as perdas realmente liquidadas das tentativas anteriores. Essa operação deve aparecer como interrompida/incompleta, não como perda completa nem como operação de impacto financeiro zero.
- Liberar a estratégia e o recebimento de novos sinais sem reusar a aposta recusada. Não desligar o robô por essa recusa; manter as regras existentes de Stop Win, Stop Loss e desligamento pelo usuário. Nunca reduzir fichas automaticamente para caber no saldo.

## Implementação

1. **Tratamento definitivo da recusa:** no despacho Real, quando `/balance` confirmar saldo inferior ao `total_stake` antes de criar `betId` ou trava, registrar imediatamente uma recusa terminal para o sinal e concluir a etapa pendente de forma atômica no banco. Usar o `signal_id`, `operation_id`, estágio e saldo confirmado para assegurar que apenas a tentativa ainda não enviada seja encerrada. Manter falhas transitórias de consulta de saldo em caminho separado, sem declarar saldo insuficiente sem confirmação.
2. **Histórico e apresentação:** distinguir “sem aposta nesta etapa” de “sem perdas nesta operação”. Preservar o resultado financeiro já realizado, não contabilizar esta operação como perda completa e mostrar a causa específica no feed, relatório e auditoria administrativa. Ajustar a classificação de operação interrompida somente onde necessário, sem alterar Demo.
3. **Prevenção de repetição:** evitar que a ingestão reenvie o sinal recusado e que a recuperação genérica o reclassifique como `confirmation_timeout`. Se houver uma alteração de saldo antes da recusa, usar apenas a última consulta confirmada no próprio despacho; um futuro sinal novo será avaliado novamente com saldo atualizado.
4. **Verificação:** testes offline para entrada sem saldo, Gale 1/2 após perdas confirmadas, saldo exato, saldo indisponível, concorrência/idempotência, Stop Win/Loss e não envio após recusa. Conferir no banco o estado já encerrado da operação afetada e sua representação no relatório; corrigir somente sua classificação auditável, se preciso, sem reabrir o sinal, fabricar liquidação ou fazer uma aposta real.

## Detalhes técnicos

A rotina `execute-1win-bet` já verifica `amount < signal.total_stake` antes do claim e devolve 409; `ingest-roleta` consulta repetidamente os sinais sem `gateway_request_id` até a rotina `recover_unqueued_iautobet_real_operations` limpá-los após três minutos com a mensagem genérica. Criar uma transição protegida por permissão de serviço, bloqueio transacional da operação e verificações `gateway_request_id IS NULL`/`acked_at IS NULL`. A transição deve guardar motivo, valor necessário e saldo confirmado, registrar a atividade com o prejuízo já realizado em separado, limpar a pendência e impedir o reenvio. Não alterar o saldo da 1win, não criar aposta nem modificar a gestão de fichas/gales/ciclos.
