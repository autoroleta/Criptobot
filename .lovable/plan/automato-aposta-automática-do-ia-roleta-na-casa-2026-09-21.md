# Automato — aposta automática do IA Roleta na casa

Entendi o plano do Claude e ele bate com o que já existe aqui. Hoje o IA Roleta já tem metade do caminho pronto: quando o usuário gera um sinal, ele é gravado e publicado numa "sala" em tempo real exclusiva daquele usuário (o canal IAutoBet), com chave revogável, confirmação de execução e regra de fila para a próxima abertura da mesa. O que falta é o motor que realmente clica na casa de apostas e o menu onde o usuário configura o gerenciamento dele.

Decisões já fechadas: começa só na sua conta, o motor na VPS ainda precisa ser criado, a senha da casa fica guardada criptografada, e a primeira versão já aposta de verdade.

## Como vai funcionar para o usuário

1. Novo item "Automato" no IA Roleta, visível apenas para a sua conta nesta fase.
2. Dentro dele, um formulário de gerenciamento: valor da ficha, quantidade de gales, multiplicador do gale, quantidade de ciclos, multiplicador do ciclo, proteção no zero (com multiplicadores próprios de gale e ciclo no zero), stop win, stop loss, e-mail e senha da casa, e o seletor "Aposta automática ligada/desligada".
3. Ao clicar em Concluir, o sistema faz um teste de conexão com a casa e traz o saldo real da banca.
4. O saldo e o estado (conectado, operando, parado por stop) ficam visíveis num indicador fixo no topo da tela da roleta.
5. O usuário gera o sinal exatamente como hoje. Se o modo automático estiver ligado, a mesma indicação é enviada para execução real; se estiver desligado, nada muda no comportamento atual.
6. Cada aposta enviada, recusada, enfileirada ou liquidada aparece num histórico dentro do Automato.

## Regras de operação

- O sinal nunca é perdido: se a mesa estiver girando ou sem tempo útil, ele aguarda a próxima abertura de apostas, com limite de 10 minutos (regra já existente).
- Uma posição de fila por mesa: um sinal novo para a mesma mesa substitui o anterior.
- Gale e ciclo seguem a mesma regra de fila.
- Trava antes de apostar se o saldo não cobrir o pior caso do gale configurado.
- Stop win / stop loss desligam a automação na hora e descartam o que estiver na fila.
- Botão de pânico: para tudo imediatamente.

## Etapas

### Etapa 1 — Motor na VPS (preciso do acesso SSH)
Criar na VPS um serviço que recebe uma ordem de aposta e executa usando o que o AutoRoleta já sabe fazer: autenticar na casa, abrir a sessão da mesa e enviar a aposta. Esse serviço expõe três operações: testar conexão e devolver saldo, executar uma aposta, e parar tudo. Ele só aceita chamadas assinadas pelo IA Roleta.

### Etapa 2 — Ponte no backend
Uma função no nosso backend recebe o sinal, lê a configuração do usuário, decide stake (entrada, gale ou ciclo), chama a VPS e grava o resultado na tabela de execuções que já existe.

### Etapa 3 — Menu Automato no app
Tela nova, isolada, com o formulário, o teste de conexão, o indicador de saldo e o histórico. O único ponto tocado fora do módulo é o gancho depois da criação do sinal, que hoje já publica no canal.

### Etapa 4 — Validação na sua conta
Teste real com ficha mínima e stop loss baixo, conferindo saldo antes e depois, gale, ciclo, proteção no zero e o botão de pânico.

## Segurança das credenciais

- A senha da casa é cifrada com uma chave dedicada, guardada fora do banco; nunca é devolvida para a tela nem aparece em registros.
- Sempre que a casa permitir, guardamos a sessão e usamos a senha só para renovar.
- Toda aposta fica registrada para auditoria.
- O acesso ao Automato é restrito por papel; nesta fase, só a sua conta.

## Detalhes técnicos

**Já existe (não recriar):** `iautobet_bot_keys` e `iautobet_executions` com RLS; edges `iautobet-session`, `iautobet-ack`, `iautobet-last-signal`, `iautobet-issue-key`; `src/lib/iautobetSignalBus.ts` publicando no canal `iautobet:<room_key>` com `valid_until`, `queue_until` e `queue_policy: 'next_open_round'`; publicação disparada em `useRoletaHistory.startPlay`; documentação em `docs/iautobet-realtime.md`.

**Novas tabelas**
- `iautobet_configs(user_id, stake, gale_count, gale_multiplier, cycle_count, cycle_multiplier, zero_protection, zero_gale_multiplier, zero_cycle_multiplier, stop_win, stop_loss, max_per_round, auto_enabled, status, updated_at)` — RLS por `auth.uid()`, GRANT `authenticated` + `service_role`, sem `anon`.
- `iautobet_accounts(user_id, house, username, password_cipher, session_cipher, last_balance, last_check_at, connected)` — colunas cifradas nunca expostas ao cliente; `SELECT` do usuário só através de uma view/função que omite os campos cifrados.
- `iautobet_sessions_log(user_id, event, detail, created_at)` para auditoria de conexão e paradas.

**Novas edge functions**
- `iautobet-config` (GET/POST): lê e grava a configuração; cifra a senha com `IAUTOBET_CRED_KEY` (AES-GCM via WebCrypto) antes de persistir.
- `iautobet-connect`: chama a VPS para autenticar e devolver saldo; grava `last_balance` e `connected`.
- `iautobet-place`: recebe `signal_id`, resolve stake conforme estágio (entrada / gale N / ciclo N), valida stop win/loss e saldo mínimo, chama a VPS e grava em `iautobet_executions`.
- `iautobet-panic`: desliga `auto_enabled`, manda parada para a VPS e limpa a fila.

**Contrato com a VPS** (`https://<vps>/autoroleta/v1`, header `x-iaroleta-signature` = HMAC do corpo com `IAUTOBET_VPS_SECRET`)
- `POST /connect` → `{ user_ref, house, username, password }` → `{ ok, balance, currency, session_ref }`
- `POST /bet` → `{ user_ref, session_ref, table, numbers[], chips_per_number, stake_total, stage, deadline }` → `{ accepted, status, bet_ref, error }`
- `POST /stop` → `{ user_ref }` → `{ ok }`
- `GET /balance` → `{ balance }`
- Regra de ouro mantida: a VPS aposta na lista `numbers` do sinal; `bet_area` serve só para saber a forma de clicar na mesa.

**Segredos (todos criados):** `IAUTOBET_VPS_URL` = http://187.77.240.224:8765/autoroleta/v1, `IAUTOBET_VPS_SECRET` (HMAC compartilhado), `IAUTOBET_CRED_KEY` (cifra das senhas).

**Etapa 1 entregue (21/09):** serviço `iaroleta-automato.service` ativo na VPS (`/root/robos/iaroleta_automato/server.py`, porta 8765, HMAC verificado, credenciais seladas AES-GCM e mantidas só em memória). Mesas Evolution na fase 1: Roleta_ao_Vivo, Lightning_Roulette, XXXtreme_Lightning_Roulette. Casa: CashBet. Falta: teste real com ficha mínima + stop loss baixo na conta do usuário.

**Frontend**
- `src/pages/RoletaAutomato.tsx` + `src/components/roleta/automato/*` (formulário, card de conexão/saldo, histórico).
- `src/hooks/useAutomato.ts` com a configuração, o estado da conexão e o envio da ordem.
- Rota nova em `src/App.tsx` (única alteração estrutural) e um botão de acesso no `RoletaHeader` visível apenas para a conta liberada, via `src/lib/adminFeatures.ts`.
- Gancho: onde hoje o sinal é publicado no canal, se `auto_enabled`, também chama `iautobet-place`. Nada mais no fluxo do jogo muda.

## O que preciso de você

O acesso SSH da VPS do AutoRoleta, para eu criar ali o serviço da Etapa 1 e conferir como o motor atual autentica e envia a aposta. Sem isso, consigo entregar as Etapas 2 a 4 com o contrato acima documentado, mas a execução real fica parada até a VPS existir.

## Fora do escopo

Nada de Aviator, Mines, BacBo, checkout, licenças, preços ou páginas existentes é alterado. Não publicarei.
