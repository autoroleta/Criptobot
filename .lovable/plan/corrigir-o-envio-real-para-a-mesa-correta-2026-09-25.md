# Corrigir o envio Real para a mesa correta

## Diagnóstico confirmado

- O sinal é criado e entregue ao motor normalmente.
- A aposta é recusada antes de chegar à 1win com `usuário não está em operação`.
- A conta está marcada como pronta, porém a sessão atual registrada está em `luckyjet`, enquanto o sinal solicita `v_pragmatic:1winautoroulette`.
- O conector mantém um conjunto de mesas anteriormente aceitas. Assim, uma mesa pode continuar sendo tratada como ativa mesmo depois que a sessão mudou para outro jogo.
- O aceite do comando `operate` está sendo usado como confirmação cedo demais; ele não garante que a 1win terminou de abrir a roleta solicitada.

## Implementação

1. **Controlar somente a mesa realmente ativa**
   - Trocar o histórico de mesas “ativas” por um estado atual por conta.
   - Ao solicitar troca de mesa, invalidar imediatamente a mesa anterior.
   - Só considerar a sessão pronta quando a resposta confirmar a mesma conta e exatamente o mesmo `gateway_roulette` solicitado.

2. **Aguardar confirmação real antes da aposta**
   - Não enviar `bet` apenas porque `operate` respondeu `ok`.
   - Exigir `inOperation/onTable` para a roleta correta, vindo no status ou explicitamente na resposta do `operate`.
   - Remover o atraso fixo que hoje pode disparar a aposta sem confirmação.

3. **Recuperar a sessão com segurança**
   - Se o motor responder “não está em operação”, invalidar o estado local, repetir `operate` uma única vez e aguardar novamente a confirmação da mesa.
   - Se a confirmação não chegar, encerrar a entrada como recusada com a mensagem “A 1win não confirmou a entrada na mesa; nenhuma aposta foi realizada”.
   - Não repetir indefinidamente e não criar aposta duplicada.

4. **Manter banco e tela coerentes**
   - Registrar `ready` somente para a roleta realmente confirmada.
   - Corrigir a anotação da fila para não mostrar `accepted_by_betsvc` quando a resposta foi uma recusa.
   - Mostrar no Terminal Real a mesa solicitada, a mesa atualmente confirmada e cada tentativa de `operate`.

## Validação sem aposta real

- Testes simulados para troca `Lucky Jet → Auto Roulette Pragmatic`.
- Testes para confirmação correta, confirmação de mesa diferente, timeout e única repetição segura.
- Confirmar que nenhuma mensagem `bet` é construída antes da confirmação exata da mesa.
- Verificar idempotência, ausência de duplicidade e encerramento correto das estratégias recusadas.
- Executar testes do conector, funções Real, tipagem e compilação.
- Publicar os componentes atualizados, mas manter o Bot desligado e não realizar aposta real durante a validação.
