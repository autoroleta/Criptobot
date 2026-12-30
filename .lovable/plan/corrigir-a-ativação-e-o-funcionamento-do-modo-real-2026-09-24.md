# Corrigir a ativação e o funcionamento do modo Real

## Diagnóstico confirmado

A conta 1win está autenticada e o saldo está chegando corretamente:

- conta marcada como conectada;
- saldo real confirmado em **R$ 21,12**;
- comunicação do conector atualizada recentemente;
- acesso ao modo Real liberado;
- chave interna do conector ativa.

O modo Real não liga por uma divergência entre a tela e a validação do servidor:

1. Ao conectar, a consulta de saldo grava a sessão como **`prepared`**.
2. A tela considera a conta pronta quando recebeu login e saldo, portanto libera o botão “Ligar sistema”.
3. A função atualmente instalada no banco ainda exige **`session_status = 'ready'`**, comunicação do conector e saldo com menos de dois minutos.
4. Assim, o clique passa pela tela, mas é recusado no servidor com **`real_session_required`**.

A versão mais simples já existe no arquivo de migração do projeto, mas não corresponde à função que está efetivamente instalada no banco. Essa diferença explica por que a interface diz “Conta conectada” e, logo depois, informa que não conseguiu ligar.

## Outros pontos que impedem operações mesmo após ligar

- Existem **14 estratégias Real**, porém só **3 estão prontas** e atualmente nenhuma está ativa porque o Bot Real está desligado. Ao ligar corretamente, essas 3 devem ser ativadas automaticamente.
- Dos geradores Real, **Auto Roulette** está ativo; **Mega Roulette** e **Immersive Roulette Deluxe** estão com erro de análise.
- Apenas **Auto Roulette** possui hoje o conjunto completo de resultado recente, destino Real e verificação Real. As outras mesas não devem operar até confirmação verdadeira.
- Os sinais antigos da **American Roulette** foram encerrados com `real_table_unmapped`; nenhuma entrada foi enviada. Isso é o bloqueio de segurança esperado, não a causa do erro atual ao ligar.
- O backend está saudável no momento, embora algumas consultas tenham oscilado durante a recuperação anterior.

## Implementação

1. Alinhar a validação instalada no banco ao fluxo comercial definido: acesso Real liberado, chave interna ativa e saldo confirmado permitem ligar o sistema.
2. Manter as validações de segurança no momento de criar/enviar cada sinal: feed recente, mapeamento correto e mesa Real verificada.
3. Evitar que a atualização de saldo rebaixe uma sessão já pronta para `prepared`, preservando o estado operacional informado pelo conector.
4. Fazer a tela exibir o motivo exato de qualquer recusa, em vez de “não foi possível ligar o sistema”.
5. Ao ligar, ativar automaticamente somente as estratégias Real prontas; manter as demais pausadas.
6. Manter Mega e Immersive indisponíveis para operação Real enquanto seus erros/verificações não forem resolvidos; não criar destinos por aproximação.

## Validação segura

- Confirmar que o botão liga o estado Real e ativa as 3 estratégias prontas.
- Confirmar que o modo Demo é desligado automaticamente ao ligar o Real, pois apenas um modo pode operar por vez.
- Confirmar que Auto Roulette chega até a análise de padrão.
- Simular bloqueios de mesa sem integração e verificar a mensagem explícita.
- Validar fila e idempotência sem enviar aposta real.
- Executar testes da interface, funções de ativação, criação de sinais e conector.

Nenhuma credencial será alterada e nenhuma aposta real será executada durante a correção.
