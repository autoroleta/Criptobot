# Adicionar Mega Roulette ao modo Real

## Objetivo
Liberar a **Mega Roulette** (`v_pragmatic:megaroulette`) de forma progressiva e segura, mantendo todas as regras atuais de estratégias, gales, ciclos, limites e liquidação.

## Situação confirmada
- A mesa já está cadastrada como `Mega_Roulette`.
- O feed está ativo e recente: há resultados reais chegando continuamente e rodadas distintas registradas.
- O identificador de entrada na 1win já está definido: `v_pragmatic:megaroulette`.
- O modo Demo já possui estratégias prontas e ativas nessa mesa.
- O bloqueio atual é somente a ausência da confirmação de entrada na mesa no modo Real.

## Implementação
1. **Criar uma verificação segura de conexão da mesa**
   - Disponibilizar ao administrador uma ação específica para testar a Mega Roulette.
   - Usar a conta 1win já conectada e o canal existente do betsvc.
   - Enviar somente o comando `operate` para `v_pragmatic:megaroulette`.
   - Aguardar a confirmação `inOperation`/`onTable` da mesa correta.
   - Fechar a conexão sem construir ou enviar qualquer comando de aposta.

2. **Registrar a prova da conexão**
   - Gravar `real_handshake_confirmed_at` apenas quando a resposta confirmar exatamente a Mega Roulette.
   - Em falha, manter a mesa bloqueada e registrar um motivo claro, sem substituir o destino por outra roleta.
   - Tornar a verificação repetível e segura, sem duplicar cadastros ou afetar operações existentes.

3. **Liberar a mesa progressivamente**
   - Confirmar novamente que o feed continua recente antes da ativação.
   - Alterar a Mega Roulette de Demo para Real somente quando feed e conexão estiverem confirmados.
   - Permitir que geradores automáticos e estratégias manuais Real usem a mesa conforme o mesmo fluxo do Demo.
   - Não modificar estratégias, histórico ou cálculos já existentes.

4. **Melhorar a informação para o administrador**
   - Mostrar separadamente: feed confirmado, conexão com a mesa confirmada e disponibilidade no Real.
   - Exibir o motivo exato se a 1win não reconhecer ou não entrar na Mega Roulette.
   - Nunca apresentar a mesa como funcional antes das duas confirmações.

## Validação
- Confirmar resultados novos e deduplicados da Mega Roulette em pelo menos três rodadas.
- Executar o teste `operate` e comprovar que nenhuma mensagem `bet` foi enviada.
- Confirmar que a resposta pertence a `v_pragmatic:megaroulette`.
- Verificar que a mesa aparece nos seletores e geradores do modo Real após a confirmação.
- Simular geração e preparação de sinal sem envio de aposta.
- Executar testes automatizados, validação de tipos e compilação.
- Conferir que Auto Roulette Pragmatic e todas as demais mesas permanecem inalteradas.

## Segurança
- Nenhuma aposta real será executada durante esta implementação.
- Credenciais, chaves e tokens não serão exibidos nem alterados.
- O Bot do usuário não será ligado ou desligado.
- Se o serviço não confirmar a mesa correta, a Mega Roulette continuará desabilitada no Real e o bloqueio será reportado exatamente.

## Informação necessária
A autorização para usar a conexão 1win cadastrada apenas no teste de entrada na mesa já foi concedida. Nenhuma outra informação é necessária neste momento; se o serviço exigir uma ação manual dentro da 1win, ela será solicitada somente após o teste retornar esse bloqueio.
