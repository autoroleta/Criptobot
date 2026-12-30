# Envio de e-mails com Resend no IA Roleta

## Estado atual (confirmado)
- Conexão Resend "iaroleta" já vinculada ao projeto; `RESEND_API_KEY` disponível nas Edge Functions via gateway (`connector-gateway.lovable.dev/resend`).
- Nenhum envio de e-mail existe hoje: nenhum código usa Resend. Ou seja, ainda **não está funcionando** — falta implementar.
- Autenticação da roleta usa e-mails virtuais `{telefone}@roleta.app`; e-mails reais ficam em `roleta_licenses.email`, pedidos Cakto/Stripe e no modal de e-mail do app.

## Escopo aprovado
1. **Confirmação de licença/compra** — e-mail ao comprador quando a licença for ativada.
2. **Recuperação de senha por e-mail** — link de redefinição enviado por e-mail (hoje é só via Telegram).
3. **Follow-up de leads** — e-mails para leads que abandonaram cadastro/checkout (usa Resend, serviço já escolhido; o sistema interno de e-mails da plataforma não cobre remarketing).

## Implementação

### 1. Helper compartilhado
- `supabase/functions/_shared/resendEmail.ts`: envio via gateway com `LOVABLE_API_KEY` + `RESEND_API_KEY`, validação de entrada, log de status/erro do provedor, sem expor secrets. Falha de e-mail **nunca** bloqueia pagamento, licença ou login.

### 2. Confirmação de licença
- Gancho em `cakto-webhook`, `stripe-webhook` e `roleta-activate-license-v2`: após licença ativada com e-mail real (ignora `@roleta.app`), envia "Sua licença IA Roleta está ativa" com plano, validade e link de acesso.
- Idempotente: chave por `license_id` para não duplicar em retry de webhook.
- Templates em pt-BR, es, en e pt-PT conforme mercado da compra.

### 3. Recuperação de senha por e-mail
- Estender `roleta-reset-password`: se o usuário tiver e-mail real cadastrado, gera link de recuperação (via admin do backend) e envia por Resend, além do fluxo Telegram existente (que continua intacto).
- Rate limit já existente é preservado; resposta genérica para não revelar se o e-mail existe.

### 4. Follow-up de leads
- E-mail para lead com e-mail real que parou antes da compra (ex.: pediu PIX/acesso e não pagou), integrado ao sistema de follow-up existente (`followup_sequences`/`process-followups`) como canal adicional "email".
- 1 e-mail por etapa por lead, com registro em `followup_logs` (reaproveitando analytics do funil).

### 5. Remetente
- Envio exige domínio verificado no Resend (ex.: `IA Roleta <contato@iaroleta.com>`). **Pendente:** confirmar qual domínio/remetente está verificado na conta Resend — sem isso só dá para enviar ao próprio dono da conta.

## Fora do escopo
- Sem alterar Cakto, Stripe, preços, idiomas das páginas, geo-routing ou páginas comerciais.
- Sem mudar login por telefone, trial ou licenças existentes.
- Frontend: nenhuma tela nova neste estágio (apenas backend).

## QA
- Typecheck/build.
- Teste de envio real para o e-mail do dono (único garantido antes de verificar domínio).
- Webhook duplicado não envia e-mail duplicado.
- Compra sem e-mail real não quebra ativação.
- Reset: e-mail inexistente retorna resposta genérica; rate limit funciona.
- Remover dados de teste ao final.
- Não publicar frontend em produção neste turno.
