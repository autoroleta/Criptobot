# Compra duplicada do Rodrigo: diagnóstico e correção

## O que aconteceu (verificado no banco)

O Rodrigo de castro cerqueira (19997087465) tem **dois pedidos diferentes**, com códigos de transação distintos:

1. 22:10 — plano Mensal, R$ 97,99, **pago** (PIX confirmado às 22:11).
2. 22:11:59 — plano Mensal, R$ 97,99, **aguardando** — é um segundo PIX gerado (evento "pix gerado") cerca de 40 segundos depois do pagamento.

Ou seja: ele (ou o checkout aberto em outra aba) gerou um novo código PIX logo após já ter pago. Não é falha de liberação — o acesso dele está ativo e o pagamento foi reconhecido. O único efeito é um pedido "aguardando" fantasma poluindo o Financeiro. Hoje é o único caso assim na base.

## Correção proposta

1. **No recebimento de pedidos**: quando chegar um pedido "aguardando" e já existir um pedido **pago** do mesmo telefone + mesmo plano nas últimas 24 horas, o novo pedido é gravado já como **cancelado (duplicado)**, com uma observação explicando o motivo. Nada de licença é alterado.
2. **Se o duplicado for pago de verdade depois** (pagamento em dobro), ele volta a aparecer normalmente como pago — assim nunca perdemos uma venda real.
3. **No painel Financeiro**: pedidos marcados como duplicados ganham uma etiqueta "Duplicado" e ficam fora do filtro "Aguardando" por padrão, com um filtro próprio para conferência.
4. **Limpeza pontual**: marcar o pedido fantasma do Rodrigo como cancelado/duplicado, para o painel refletir uma única venda.

## Detalhes técnicos

- `supabase/functions/cakto-webhook/index.ts`: antes de inserir um pedido novo com `status = 'pending'`, consultar `cakto_orders` por `customer_phone` + `plan` + `status = 'paid'` nas últimas 24h; havendo resultado, gravar `status = 'canceled'` e `notes = 'Duplicado: cliente já possui pagamento aprovado'`. Eventos de aprovação continuam sobrescrevendo o status normalmente (a proteção atual de não rebaixar pedido pago é mantida).
- `src/components/admin/CaktoFinance.tsx`: badge "Duplicado" quando `notes` indicar duplicidade, e ajuste do filtro "Aguardando" para escondê-los.
- Atualização de dados: um UPDATE pontual no pedido `16ea02ba-…` do Rodrigo.
