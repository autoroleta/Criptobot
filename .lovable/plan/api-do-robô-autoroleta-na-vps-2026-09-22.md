# API do robô AutoRoleta na VPS

## Objetivo
Substituir o contrato atual do robô pela API informada, publicada na VPS atual, com uma chave exclusiva por usuário e gerenciamento pelo painel administrativo.

## Contrato público na VPS
- Disponibilizar `GET /signal`, `POST /signal/{signal_id}/ack` e `wss://<host>/signal` exatamente nos formatos definidos.
- Exigir `x-api-key` nas chamadas REST; não aceitar chave em query string ou body.
- Validar `roulette` e `since`, sem repetir o último sinal confirmado ou informado pelo cliente.
- Padronizar todos os erros como `{ "error": "codigo" }`, com os status 401, 403, 404, 429 e 500 especificados.
- Implementar autenticação como primeira mensagem do WebSocket, ping/pong, envio de sinal e confirmação pelo mesmo núcleo usado no REST.
- Usar catálogo dinâmico: somente mesas ativas no painel serão aceitas, mantendo o nome exato cadastrado.

## Fila confiável de sinais
- Localizar o ponto real em que o motor confirma uma nova operação e criar uma saída persistente por usuário, antes da entrega REST/WebSocket.
- Converter apostas canônicas para `legs[]`: cor, paridade, dúzia, coluna, baixo/alto, número exato e Bac Bo quando existir no catálogo ativo.
- Preservar quantidade de fichas, mesa, expiração, entrada, gales, ciclos e comando de parada sem alterar regras financeiras ou progressões.
- Garantir uma única entrega lógica por `signal_id`, com retomada após reconexão, deduplicação por `since` e confirmação idempotente.
- Registrar entrega, confirmação, falha e expiração para auditoria, sem movimentar banca apenas por consultar um sinal.

## Chaves individuais no painel
- Corrigir o gerenciamento atual para o administrador emitir, visualizar o estado e revogar a chave de cada usuário.
- A chave crua começará com `iab_`, aparecerá somente uma vez e ficará armazenada apenas como hash.
- Mostrar no painel: rótulo, situação, criação, último uso e ações de gerar novamente, copiar na emissão e revogar.
- Exigir administrador autenticado no painel; não criar nem expor uma `x-admin-key` fixa no navegador.
- Ao gerar uma nova chave para o mesmo usuário, revogar a anterior para manter uma chave ativa por usuário.

## Integração VPS e segurança
- Inspecionar o serviço ativo na VPS antes da alteração e implantar as novas rotas no processo existente, sem colocar credenciais administrativas no código.
- Reutilizar a ponte assinada já existente entre a VPS e o backend para validar chaves, buscar sinais e gravar confirmações.
- Aplicar limite de requisições por chave e IP, validação estrita de UUID/body, comparação segura de hashes e logs sem a chave crua.
- Remover do fluxo ativo o contrato antigo (`x-bot-key`, body `botKey`, rotas `iautobet-*` para o robô e canal antigo), após confirmar que o novo contrato passou nos testes.

## Compatibilidade de estados
- Mapear `placed`, `skipped` e `failed` para o histórico interno sem confundir confirmação de envio com resultado financeiro da rodada.
- `unknown_signal` será retornado quando o sinal não existir ou pertencer a outro usuário.
- Chave inexistente gera `invalid_key`; chave revogada/inativa gera `inactive_key`.
- Um ACK repetido não criará execuções duplicadas nem repetirá efeitos.

## Validação antes da troca
- Testes automatizados do mapeamento de todas as seleções e números de 0 a 36.
- Testes REST para sinal disponível, fila vazia, filtro por mesa, `since`, expiração, erros e ACK idempotente.
- Testes WebSocket para autenticação, recusa, ping/pong, entrega, reconexão e ACK.
- Teste de isolamento com duas chaves de usuários diferentes, garantindo que nenhuma veja ou confirme sinais da outra.
- Teste no painel: gerar chave, copiar uma única vez, consultar último uso, revogar e confirmar bloqueio imediato.
- Teste ponta a ponta na VPS com uma operação demo: criar sinal, receber por REST e WebSocket, confirmar e verificar o relatório em tempo real.
- Fazer a troca somente após os testes; documentar a URL final e exemplos prontos para o robô.

## Detalhes técnicos
- Alterações de banco serão aplicadas por migração, com permissões explícitas, RLS e acesso administrativo seguro.
- O serviço da VPS será a fachada pública; o backend continuará como fonte confiável de usuários, chaves, catálogo e auditoria.
- Nenhuma chave real será hardcoded ou exibida em logs, respostas administrativas posteriores ou listagens.
