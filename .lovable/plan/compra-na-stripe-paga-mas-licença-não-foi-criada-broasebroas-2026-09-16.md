# Compra na Stripe paga, mas licença não foi criada (broasebroas@gmail.com)

## O que foi verificado

- A compra existe e está **paga**: plano anual, R$ 147, 15/09 às 21:27 (horário de SP), mercado PT, e-mail broasebroas@gmail.com.
- O aviso de pagamento da **conta nova** da Stripe chegou e foi aceito (dois eventos processados com sucesso) — o webhook está funcionando.
- **Não existe nenhuma licença** com esse e-mail no sistema.
- O checkout veio **sem telefone**.

## Causa confirmada

Quando a compra não tem telefone, o sistema cria a licença usando o e-mail e grava o telefone com o texto fixo `sem-telefone`.
O campo de telefone da tabela de licenças **não aceita valor repetido**. Esse mesmo texto já tinha sido usado na compra anterior (Monica, 15/09).
Resultado: a criação da licença foi recusada pelo banco, o erro não era checado, e a compra ficou paga sem acesso liberado. Qualquer outra compra internacional sem telefone teria o mesmo problema.

## Correção

1. **Liberar agora o acesso da Broas**: criar a licença anual ativa (válida até 15/09/2027) com o e-mail da compra e ligá-la ao pedido da Stripe. Quando ela criar a conta com esse mesmo e-mail, o acesso entra sozinho (a ligação por e-mail já existe). Se preferir, também posso ligar direto a uma conta já criada — me diga o telefone que ela usou.

2. **Evitar novos casos**: quando o pagamento vier sem telefone, usar um identificador único por compra em vez do texto fixo, de modo que cada compra internacional gere a sua própria licença. Antes de criar, procurar licença existente pelo mesmo e-mail para não duplicar.

3. **Não falhar em silêncio**: registrar o erro quando a criação da licença for recusada, para que a próxima falha apareça no diagnóstico em vez de sumir.

## Detalhes técnicos

- Tabela `public.roleta_licenses` tem `UNIQUE (phone)`; `stripe-webhook → activateLicense()` insere `phone: "sem-telefone"` no caminho "e-mail real sem telefone" — a segunda inserção viola a unicidade e `.select("id").single()` devolve nulo sem log.
- Ajuste em `supabase/functions/stripe-webhook/index.ts`:
  - antes do insert, buscar licença por `email` (case-insensitive) e atualizar se existir;
  - placeholder único: `sem-telefone-<8 primeiros do session/PI>`;
  - logar `error` do insert/update.
- Redeploy apenas da função `stripe-webhook`.
- SQL pontual: inserir a licença da Broas (`plan: anual`, `status: active`, `expires_at` = pagamento + 365 dias, `amount_paid` 147, `email`) e atualizar `stripe_orders.license_id` do pedido `ca27204c-5c01-46c8-ac10-b92efb0c7a48`.

## Fora do escopo

Cakto e todo o fluxo Brasil, preços, painel admin, motor de sinais, Aviator/Mines/BacBo e demais páginas.
