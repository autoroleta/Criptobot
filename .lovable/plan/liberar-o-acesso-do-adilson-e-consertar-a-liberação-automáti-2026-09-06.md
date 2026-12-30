# Liberar o acesso do Adilson e consertar a liberação automática

## O que encontrei

- Nenhuma compra foi registrada no sistema: a lista de pedidos da Cakto está totalmente vazia (0 registros).
- A rotina que recebe o aviso de pagamento da Cakto nunca foi executada nenhuma vez (nenhum registro de execução).
- Motivo: essa rotina não está marcada como "aberta ao público" na configuração do backend. Por isso, o aviso enviado pela Cakto é recusado antes de chegar ao nosso código, e nada é gravado nem liberado.
- O Adilson existe no sistema como visitante (nome "Adilson", telefone 19996850224, 3 análises grátis usadas), mas sem nenhuma licença.
- Hoje só existem 3 licenças ativas no total, todas criadas manualmente — nenhuma veio de compra automática.

## O que farei

1. **Liberar o Adilson agora**: criar a licença mensal ativa para o telefone 19996850224, com validade de 30 dias, já vinculada à conta dele quando existir cadastro com esse número. Assim que ele entrar com o telefone, o acesso aparece liberado.
2. **Consertar a liberação automática**: marcar a rotina do aviso de pagamento da Cakto como pública (e também a de ativação de licença, que está no mesmo caso), para que os próximos pagamentos liberem sozinhos.
3. **Registrar a compra do Adilson** na lista de pedidos, marcada como paga e ligada à licença, para o financeiro ficar correto.
4. **Testar** enviando um aviso de pagamento de teste para confirmar que agora ele é aceito, grava o pedido e cria a licença — e depois apagar o registro de teste.

## Confirmação necessária

- O telefone 19996850224 é mesmo o do Adilson e é o mesmo usado na compra? Se ele comprou com outro número, o acesso precisa ser criado no número da compra.
- Valor pago no mensal: usarei R$ 47 se você não indicar outro.

## Detalhes técnicos

- Adicionar `[functions.cakto-webhook] verify_jwt = false` e `[functions.roleta-activate-license] verify_jwt = false` em `supabase/config.toml` (ambas ausentes hoje; sem isso o gateway devolve 401 antes de executar a função).
- Inserir em `roleta_licenses`: phone `19996850224`, plan `mensal`, status `active`, `activated_at = now()`, `expires_at = now() + 30 dias`, `amount_paid = 47`, `auth_user_id` resolvido pelo e-mail virtual `19996850224@roleta.app` se existir.
- Inserir em `cakto_orders` o pedido correspondente (`product = 'roleta'`, `plan = 'mensal'`, `status = 'paid'`, `license_id` da licença criada).
- Verificar também se a URL do webhook configurada na Cakto inclui o parâmetro `secret` (ou o cabeçalho `x-cakto-secret`) igual ao segredo `CAKTO_WEBHOOK_SECRET` — caso contrário a validação recusa com 401 mesmo após a correção; se necessário te informo o formato exato da URL a colar na Cakto.
