# Corrigir definitivamente a terceira tentativa e o falso desligamento Real

## Diagnóstico confirmado

- As duas terceiras tentativas anteriores foram criadas antes da correção e saíram como uma ficha única de R$ 9 por dúzia; a integração recusou esse formato.
- A correção já está ativa no banco: valores inteiros são representados por várias fichas de R$ 1. Depois dela, um Gale 1 de R$ 3 por dúzia foi aceito e liquidado como Win usando `3 fichas × R$ 1`. Ainda não ocorreu um novo Gale 2 para validar `9 fichas × R$ 1` ao vivo.
- O erro mais recente não foi recusa da terceira tentativa. Uma entrada de R$ 1 por dúzia recebeu Win, atualizou o saldo para R$ 86,23 e foi registrada corretamente, mas o executor interpretou a resposta final da gravação como falha e desligou o Real com `settlement_reconciliation_required` mesmo com a operação já liquidada.

## Correção

1. **Reconhecer liquidação já concluída**
   - Após receber Win/Loss e gravar a operação, confirmar o estado canônico da própria fila antes de declarar falha.
   - Tratar resposta idempotente/duplicada como sucesso quando o mesmo `betId` já estiver liquidado.
   - Nunca emitir aviso de conciliação nem desligar o Real se `acked_at`, `gateway_result_at`, resultado e execução financeira já estiverem confirmados para aquela aposta.

2. **Manter a terceira tentativa com o valor exato**
   - Preservar o total configurado sem limitar a aposta: R$ 9 por dúzia será enviado como `chipValue: 1` e `chips: 9` em cada dúzia; valores com centavos usarão uma unidade comum exata, respeitando a ficha mínima de R$ 0,50 quando aplicável.
   - Não reduzir o valor, não alterar as seleções e não reaproveitar sinais antigos já recusados.

3. **Evitar novos falsos bloqueios**
   - Separar falha real de gravação de uma resposta ambígua do cliente da base.
   - Se a primeira confirmação for ambígua, reler somente a operação pelo `signalId` e `betId`; liberar a trava como liquidada quando a evidência canônica estiver completa.
   - Manter desligamento automático apenas para erro financeiro ainda não resolvido, não para uma operação já registrada.

4. **Validação sem aposta real**
   - Testar offline entrada, Gale 1 e Gale 2, incluindo R$ 9 por posição como 9 fichas de R$ 1, duas dúzias, saldo suficiente e resultado Win/Loss.
   - Testar resposta normal, resposta duplicada e resposta ambígua após liquidação, garantindo uma única execução financeira e nenhum falso desligamento.
   - Conferir que as operações antigas continuam preservadas e que o Real permanece desligado; a confirmação final do Gale 2 dependerá da próxima operação iniciada pelo usuário.

## Limites de segurança

- Não enviar aposta de teste, não religar o Real e não alterar saldo ou resultados históricos.
- Resultado continua dependendo exclusivamente do `betResult` correlacionado ao `betId` da 1win.
