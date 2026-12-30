# Rotas de envio de sinal para o IAutoBet (tempo real por usuário)

Objetivo: expor ao robô do dev um canal em tempo real onde ele escuta os sinais do IA Roleta e devolve o que executou. Cada usuário com bot ativo tem sua própria "sala". Nada do app atual muda de comportamento para quem não usa o robô.

## Como vai funcionar

1. No IA Roleta, o usuário gera uma chave do robô (token) dentro do futuro modal IAutoBet. Essa chave identifica a conta dele e nada mais.
2. O robô se conecta ao nosso servidor em tempo real usando essa chave e entra na sala exclusiva daquele usuário.
3. Toda vez que o usuário gera um sinal, o mesmo evento que hoje registra a jogada também publica o sinal na sala. O robô recebe em menos de 1 segundo: mesa, tipo de aposta, rótulo, números cobertos, número de fichas, tentativas e a hora limite para entrar.
4. O robô responde na mesma sala: "recebi", "aposta enviada", "aposta recusada/atrasada", e depois o resultado (green/red, tentativa, valor).
5. O painel do admin e o histórico do usuário passam a mostrar também o que o robô executou, sem misturar com o resultado oficial da mesa.

Situação atual verificada: hoje a jogada é gravada em `roleta_signal_history` por `useRoletaHistory.startPlay` (status `pendente`) e fechada por `finishPlay`. Não existe hoje nenhuma rota, token ou canal de saída para robôs.

## O que será criado

- Tabela de credenciais do robô (uma chave por usuário, revogável, com data de último uso).
- Tabela de execuções do robô (o que ele apostou, quanto, em que rodada, com qual resultado) — separada do histórico oficial.
- Três rotas no servidor:
  - abrir sessão do robô: valida a chave, devolve o nome da sala e um acesso temporário ao canal;
  - confirmar execução: o robô informa o que fez a cada sinal/gale;
  - consultar último sinal: para o caso de o robô ter caído e precisar se recuperar sem perder a rodada.
- Publicação do sinal na sala do usuário no mesmo momento em que a jogada é criada.

## Detalhes técnicos (para o dev)

- Transporte: canal realtime do backend (WebSocket gerenciado), sala privada `iautobet:{user_id}`. Autorização por RLS de canal — o robô só entra na sala do próprio usuário, provada pela troca de chave por um acesso temporário de curta duração.
- Tabelas novas (todas com RLS por `auth.uid()` + GRANT para `authenticated` e `service_role`, sem acesso `anon`):
  - `iautobet_bot_keys(id, user_id, key_hash, label, is_active, created_at, last_seen_at, revoked_at)` — guardamos só o hash da chave.
  - `iautobet_executions(id, user_id, signal_id → roleta_signal_history.id, stage: entrada|gale1..n|ciclo, stake, accepted, table_name, bet_payload jsonb, status: enviada|recusada|perdida|liquidada, result: green|red|null, profit, error, created_at)`.
- Edge functions novas (isoladas, nenhum arquivo existente reescrito além do ponto de publicação):
  - `iautobet-session` (POST): recebe a chave, valida hash + `is_active`, devolve `{ user_id, room, realtime_token, expires_at }` e atualiza `last_seen_at`.
  - `iautobet-ack` (POST): valida chave, valida corpo com Zod, grava em `iautobet_executions` e ecoa o estado na sala.
  - `iautobet-last-signal` (GET/POST): devolve o último sinal ainda dentro da janela de tentativas para reconexão.
- Payload do sinal publicado no canal (evento `signal`):
  `{ signal_id, user_id, table_name, bet_area, bet_type, bet_label, numbers[], base_numbers[], chip_count, attempts_max, confidence, created_at, valid_until }`.
- Ponto de publicação: em `useRoletaHistory.startPlay`, depois do insert que já existe, um `send` no canal do usuário com o `signal_id` retornado. Nada além disso muda no fluxo atual do jogo.
- Eventos de volta (evento `execution`): `{ signal_id, stage, stake, accepted, status, result, profit, error }`.
- Limites: chave revogável a qualquer momento; uma sessão ativa por chave; sinal expira em `valid_until` (a rodada seguinte da mesa) — depois disso o robô marca "sinal perdido" e não aposta.

## Fora deste escopo

Login na casa de apostas, execução das apostas, gale, ciclo, stop win/loss e o modal IAutoBet em si — tudo isso segue no checklist do dev. Aqui entregamos apenas o canal e as rotas para ele consumir.
