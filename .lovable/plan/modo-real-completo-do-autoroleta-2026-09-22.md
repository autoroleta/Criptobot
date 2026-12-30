# Modo real completo do AutoRoleta

## Objetivo
Transformar o modo real em um fluxo único e seguro: a estratégia confirma o sinal, o robô externo recebe pela API, informa se apostou e o AutoRoleta acompanha o próximo resultado da mesa até encerrar ou avançar para a próxima tentativa.

## Experiência do usuário
- Liberar o seletor **Real** apenas para usuários autorizados pelo administrador.
- No modo real, mostrar o estado da integração: sem chave, chave ativa, robô conectado recentemente, sinal aguardando, entrada confirmada, aguardando resultado, ganhou, perdeu, interrompida ou recusada.
- Permitir ao próprio usuário gerar, copiar uma única vez, substituir e revogar sua chave `iab_...`.
- Manter Bot ON/OFF independente da existência de estratégias; novas estratégias prontas entram automaticamente quando o Bot estiver ligado.
- Exibir saldo e histórico reais a partir das confirmações do robô e das liquidações, com atualização automática.
- Remover do modo real o formulário de usuário e senha da casa, pois a execução será feita pelo robô externo autenticado pela chave individual.

## Fluxo operacional único
1. O motor identifica o padrão em uma mesa autorizada e abre somente uma operação real por usuário.
2. O sinal é persistido antes da entrega, com mesa, validade, ação e todas as apostas em `legs[]`, incluindo a ficha correta de cada entrada.
3. O robô consulta `GET /signal` ou recebe por WebSocket.
4. O robô responde `placed`, `skipped` ou `failed`.
5. `placed` confirma a entrada no relatório e inicia a espera pelo próximo resultado real daquela mesa.
6. O resultado posterior à confirmação liquida somente aquela tentativa:
   - acerto encerra a operação imediatamente;
   - perda abre a próxima tentativa, respeitando a configuração existente;
   - última perda encerra a operação;
   - falha, expiração ou ausência de confirmação interrompe sem inventar resultado.
7. A próxima operação só pode começar depois do encerramento da atual.

## Segurança contra aposta duplicada
- A fila da nova API será a única origem de execução real.
- O envio direto antigo para `/bet`, o canal antigo e as chamadas automáticas antigas serão retirados do fluxo somente depois dos testes ponta a ponta.
- Cada tentativa terá identificação idempotente; reentrega, reconexão e ACK repetido não criarão nova aposta nem novo lançamento.
- Chave inválida, inativa ou de outro usuário nunca poderá ler ou confirmar sinais.
- O modo demo permanecerá isolado e inalterado.

## Administração e liberação
- Criar uma permissão individual de modo real, controlada no painel administrativo.
- Usuário não liberado continuará vendo apenas o demo e não poderá emitir chave pela função pública.
- O administrador poderá liberar/bloquear, consultar o estado da chave e revogá-la sem visualizar seu valor bruto.
- Uma nova chave revoga a anterior; no banco permanece somente o hash.

## Compatibilidade financeira
- Preservar ficha, proteção no zero, pagamentos 36x/3x/2x, gales, ciclos, stop win, stop loss e regras atuais de encerramento.
- Separar confirmação de aposta, resultado da rodada e resultado financeiro.
- `skipped` e `failed` não movimentam saldo e não contam como perda.
- O saldo real só será atualizado a partir dos valores confirmados pelo robô; não haverá simulação na carteira real.

## Alterações técnicas
- Ampliar a fila para identificar operação, estratégia, tentativa e valor monetário sem depender de rótulos.
- Criar funções atômicas para gerar o sinal real, registrar ACK e liquidar a tentativa após o resultado da mesa.
- Ligar o motor de estratégias reais à fila e ao Bot ON/OFF, com trava global por usuário.
- Unificar REST e WebSocket no mesmo núcleo de autenticação, entrega e ACK da VPS.
- Atualizar o relatório real para ler a atividade e as execuções desse fluxo.
- Atualizar o painel do usuário e o painel administrativo para chave e permissão real.

## Validação obrigatória antes da troca
- Testes determinísticos de todas as apostas externas, números 0–36, apostas mistas e proteção no zero.
- Testes de entrada, vitória imediata, perda seguida de nova tentativa, perda final, stops e expiração.
- Testes REST: fila vazia, filtro de mesa, `since`, chave inválida/inativa, isolamento entre usuários e ACK idempotente.
- Testes WebSocket: autenticação, recusa, ping/pong, entrega, reconexão e ACK.
- Teste de concorrência provando uma única operação real e uma única tentativa aberta.
- Teste ponta a ponta na VPS com aposta controlada e confirmação explícita antes de retirar o contrato antigo.
- Nenhum histórico existente será reescrito.
