# Integração WhatsApp (Evolution API) no suporte e follow-up OperAI

## Objetivo
Suporte e follow-up passam a atender por mais de um canal: o Telegram continua como está e o WhatsApp entra pela Evolution API (`https://whatsapp.operai.lat`, instância `OPERAI`). Nada de CRM paralelo: as tabelas, telas e funções que já existem são ampliadas.

## Arquitetura

```text
WhatsApp cliente ──> Evolution API ──webhook──> [evolution-webhook]
                                                  ├─ valida header secreto
                                                  ├─ dedup por provider_message_id
                                                  ├─ contato por telefone (whatsapp_contacts)
                                                  ├─ ticket channel=whatsapp + support_messages
                                                  ├─ opt-out (PARAR/SAIR/CANCELAR)
                                                  └─ cancela follow-ups pendentes do contato
SupportInbox ──> [operai-support action=agent_reply] ──> se channel=whatsapp ──> [_shared/evolution.ts] ──> Evolution
cron ──> [process-followups] ── Telegram (inalterado)
                             └─ WhatsApp (consentimento, sem opt-out, reserva de idempotência, dry-run)
```

A chave da Evolution só existe nas funções do servidor, no módulo `_shared/evolution.ts`. Ela nunca chega ao navegador, ao banco ou aos logs.

## Alterações de banco (uma migration, só acréscimos)

1. **Nova tabela `whatsapp_contacts`** (o contato pelo telefone)
   - `id uuid pk`, `phone_e164 text unique not null` (só dígitos), `user_id uuid null` (ligado a `autoroleta_profiles` quando o telefone coincidir), `push_name text`
   - `opt_in_at timestamptz`, `opt_in_source text`, `opt_out_at timestamptz`, `opt_out_reason text`
   - `last_inbound_at timestamptz`, `followup_paused_until timestamptz`, `created_at`, `updated_at`
   - RLS ligada, sem acesso anônimo, leitura só para admin (`has_role`), escrita só pelo `service_role`. GRANT para `authenticated` (select) e `service_role` (all).
2. **`support_tickets`**: incluir `channel text not null default 'app'` ('app' | 'whatsapp' | 'telegram') e `whatsapp_contact_id uuid null` com FK. Deixar `user_id` aceitar vazio (`DROP NOT NULL`) para conversas de quem ainda não tem conta OperAI; essa mudança pede sua aprovação. Índice único parcial: um ticket aberto por `whatsapp_contact_id`.
3. **`support_messages`**: incluir `direction text default 'inbound'|'outbound'`, `channel text default 'app'`, `provider_message_id text`, `delivery_status text` (pending/sent/delivered/read/failed), `delivery_error text`, `status_updated_at timestamptz`. Índice único parcial em `(channel, provider_message_id)` quando o id não for vazio; é isso que garante a idempotência.
4. **`followup_sequences`**: incluir `channel text not null default 'telegram'` ('telegram' | 'whatsapp' | 'both') e `is_promotional boolean default true`. As sequências que já existem continuam no Telegram.
5. **`followup_logs`**: incluir `channel text default 'telegram'`, `whatsapp_contact_id uuid null`, `provider_message_id text`, `dry_run boolean default false` e `idempotency_key text unique`. Deixar `telegram_user_id`/`telegram_id` aceitarem vazio (`DROP NOT NULL`), o que também pede sua aprovação. A chave tem o formato `seq:{sequence_id}:wa:{contact_id}` ou `seq:{id}:tg:{user_id}`.
6. **Nova tabela `whatsapp_connection_events`**: `id`, `state text`, `raw jsonb` (sem nenhum segredo), `created_at`. Só admin lê.

## Secrets
`EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME`, `EVOLUTION_WEBHOOK_SECRET` (gerado pelo sistema e configurado no header do webhook na Evolution) e `WHATSAPP_FOLLOWUP_MODE` (`off` | `dry_run` | `live`, começa em `dry_run`). Você cadastra os valores em Secrets. Nenhuma chave aparece no código nem no plano.

## Edge Functions

- **`_shared/evolution.ts`**: `sendText(phone, text)`, `sendMedia(phone, url, type, caption)`, `normalizePhone()` (padrão BR com 55) e `isOptOutText()` (PARAR, SAIR, CANCELAR, STOP, DESCADASTRAR, sem diferença entre maiúsculas e acentos). Os logs nunca mostram a chave nem o telefone completo (ficam mascarados).
- **`evolution-webhook`** (nova, `verify_jwt=false`):
  - Recusa com 401 se o header `x-operai-webhook-secret` não bater (comparação em tempo constante) e confere se a instância é `OPERAI`.
  - `MESSAGES_UPSERT`: ignora `fromMe=true` (evita loop), mensagens de grupo (`@g.us`) e status/broadcast. Busca ou cria o contato e o ticket WhatsApp aberto, e grava a mensagem com `ON CONFLICT (channel, provider_message_id) DO NOTHING`; se a mensagem já existia, termina aí. Atualiza `unread_admin`, `last_message_at` e `last_inbound_at`. Se o texto for opt-out, marca `opt_out_at` e responde uma única confirmação. Cancela os follow-ups pendentes do contato.
  - `MESSAGES_UPDATE`: atualiza `delivery_status` (delivered/read) pelo `provider_message_id`.
  - `CONNECTION_UPDATE`: grava em `whatsapp_connection_events`.
  - Responde 200 rápido em todos os casos, para a Evolution não ficar reenviando.
- **`operai-support`** (já existe): a resposta do atendente no ticket `channel=whatsapp` primeiro grava a mensagem como `pending`, depois envia pela Evolution e atualiza para `sent` com o `provider_message_id`, ou para `failed` com o erro. A verificação de admin no servidor continua igual, e os tickets do app não mudam.
- **`process-followups`** (já existe): o trecho do Telegram fica igual. O novo trecho WhatsApp roda nas sequências `whatsapp`/`both` e só envia se:
  - o telefone for válido;
  - houver `opt_in_at`;
  - não houver `opt_out_at`;
  - não houver resposta do cliente após o início da sequência (`last_inbound_at`);
  - o contato não estiver pausado.
  
  Antes de enviar, reserva `idempotency_key` com um INSERT único; se a chave já existe, pula, então rodar duas vezes não duplica mensagem. Em `dry_run` só registra o log com `dry_run=true`, sem enviar nada.

**Consentimento (opt-in):** é marcado quando o cliente escreve primeiro no WhatsApp ou quando o admin marca manualmente. Um telefone cadastrado no OperAI não dá consentimento automático.

## UI (admin)

- **SupportInbox:** etiqueta de canal (App / WhatsApp / Telegram) na fila e na conversa e filtro por canal. Mensagens enviadas mostram o estado (enviando, enviada, entregue, lida, falhou, com o erro ao passar o mouse). A resposta sai sempre pelo canal da conversa. No painel lateral ficam o telefone mascarado, o consentimento, o opt-out e o botão "Marcar consentimento".
- **FollowUpManager:** campo "Canal" em cada sequência (Telegram / WhatsApp / Ambos), opção "Promocional" e aviso do modo atual (Desligado / Teste / Produção). Os logs mostram canal, dry-run, erro e id da mensagem.
- **Status da conexão:** uma linha no topo do SupportInbox com o último estado da instância (conectada ou desconectada).

## Segurança e idempotência
- A chave só existe nas funções do servidor. As tabelas novas só podem ser lidas por admin, e só o servidor escreve.
- Webhook: header secreto, instância conferida, `fromMe` ignorado, mensagem repetida descartada pela restrição única.
- Envio manual: grava primeiro e envia depois; uma mensagem que falhou não é reenviada sozinha.
- Follow-up: reserva única antes do envio, opt-out sempre respeitado, uma resposta do cliente pausa a sequência.
- Telegram: o código e o comportamento continuam os mesmos (os novos campos começam com 'telegram').

## Sequência de implantação e testes
1. Migration e secrets, com `WHATSAPP_FOLLOWUP_MODE=dry_run`.
2. Publicar o `evolution-webhook` e configurar na Evolution a URL, o header secreto e os eventos MESSAGES_UPSERT, MESSAGES_UPDATE e CONNECTION_UPDATE.
3. **Teste 1 (um número):** enviar "oi" de um celular de teste e ver o ticket WhatsApp no SupportInbox. Reenviar o mesmo evento e conferir que não duplica. Mensagens enviadas pelo próprio número OperAI não devem ser gravadas.
4. **Teste 2:** responder pelo SupportInbox. O celular recebe a resposta e o estado passa para entregue/lida.
5. **Teste 3:** enviar "PARAR". O opt-out é registrado e chega uma confirmação.
6. **Teste 4 (dry-run):** criar uma sequência WhatsApp só para o contato de teste e rodar o `process-followups` duas vezes. Deve aparecer um único log com `dry_run`, nenhuma mensagem enviada, e o Telegram precisa continuar enviando normalmente.
7. **Teste 5:** passar para `live` com o número de teste, receber uma mensagem só e verificar que uma resposta cancela as próximas.
8. **Produção:** ativar as sequências reais e acompanhar os logs nas primeiras 24 horas.

## Pontos em aberto
- Que texto vale como consentimento? A proposta é: o cliente escreveu primeiro, ou o admin marcou.
- Qual mensagem de confirmação enviar depois do opt-out.
