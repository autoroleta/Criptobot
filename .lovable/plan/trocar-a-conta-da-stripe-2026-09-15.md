# Trocar a conta da Stripe

O pagamento internacional (fora do Brasil) hoje usa uma conta Stripe. O Brasil continua na Cakto e **nada muda lá**.

Para apontar tudo para a nova conta, cinco itens precisam ser trocados juntos. Se só a chave for trocada, o checkout para de funcionar (os preços antigos não existem na conta nova).

## O que você precisa fazer na nova conta Stripe

1. Criar os três produtos/preços:
   - Mensal (assinatura)
   - Anual (assinatura)
   - Vitalício (pagamento único)
   Copiar os três identificadores de preço (começam com `price_`).
2. Cadastrar o endereço de aviso de pagamento (webhook) da nova conta, com os eventos de compra concluída, fatura paga, falha de pagamento, assinatura atualizada/cancelada, reembolso e disputa. Eu te passo o endereço exato na hora de aplicar.
3. Copiar a chave secreta da conta nova e o código de assinatura do webhook.

## O que eu faço no sistema

- Substituo os cinco valores guardados em segredo: chave secreta, código do webhook e os três identificadores de preço.
- Reimplanto as três funções de pagamento internacional para passarem a usar a conta nova.
- Faço uma compra de verificação e confirmo que a liberação de acesso acontece automaticamente.

## Pontos importantes antes de trocar

- **Assinaturas ativas na conta antiga não migram.** Quem já assinou mensal ou anual continua sendo cobrado pela conta antiga. Duas opções: manter a conta antiga aberta só para essas renovações (recomendado), ou cancelar e pedir para reassinarem.
- Enquanto a conta antiga estiver recebendo renovações, o webhook dela precisa continuar ativo, senão essas renovações deixam de estender o acesso.
- Compras já feitas (ex.: a da Monica) continuam registradas normalmente; a troca não apaga nada.

## Detalhes técnicos

- Segredos a atualizar: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_ANNUAL`, `STRIPE_PRICE_LIFETIME`.
- Endpoint do webhook: `https://<projeto>.supabase.co/functions/v1/stripe-webhook`.
- Redeploy: `stripe-create-checkout`, `stripe-webhook`, `stripe-checkout-status`.
- Nenhuma alteração de código é necessária — o provedor continua decidido em `src/hooks/usePurchaseCheckout.ts` (BR → Cakto, resto → Stripe). Se você preferir aceitar o webhook das duas contas durante a transição, aí sim faço um ajuste pontual no `stripe-webhook` para validar dois códigos de assinatura.
- Fora do escopo: Cakto, preços do Brasil, painel admin, motor de sinais, Aviator/Mines/BacBo.
