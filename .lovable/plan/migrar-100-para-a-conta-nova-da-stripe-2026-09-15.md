# Migrar 100% para a conta nova da Stripe

Resumindo o estado de hoje: a venda já está saindo pela conta nova (testei e o checkout abriu com os preços novos). O que ainda depende de você é o **aviso de pagamento (webhook)**.

## Sobre o link do webhook

O link **não muda** — ele é o endereço do nosso sistema, sempre o mesmo:

```text
https://uvcusvrkrrtkjbvovukb.supabase.co/functions/v1/stripe-webhook
```

O que muda é onde ele está cadastrado: ele precisa existir **dentro da conta nova** da Stripe. Cada conta tem a própria lista de avisos e o próprio código de assinatura. Se ele só estiver cadastrado na conta antiga, as compras novas são cobradas mas o acesso não é liberado sozinho.

Passo seu, na conta nova: criar o aviso apontando para esse link, marcar os eventos de compra concluída, fatura paga, falha de pagamento, assinatura atualizada, assinatura cancelada, reembolso e disputa (criada e encerrada), copiar o código de assinatura e me passar pelo formulário seguro caso o que você salvou tenha sido de outra conta.

## Migrar tudo, sem deixar nada na antiga

Como você quer cortar de vez:

1. Na conta antiga: cancelar as assinaturas ativas (mensal/anual) e desativar o aviso de pagamento dela.
2. No nosso sistema, eu levanto quem tem assinatura mensal/anual vinda da Stripe antiga e te entrego a lista com nome, e-mail e data de vencimento.
3. Para essas pessoas, eu mantenho o acesso válido até a data já paga, para ninguém perder acesso no meio do período. Depois disso, elas assinam de novo pela conta nova normalmente.
4. Compras vitalícias não são afetadas — já estão pagas e o acesso é permanente.

## Verificação final

Depois que o aviso estiver cadastrado na conta nova, eu confiro no registro do sistema que o primeiro evento da conta nova chegou e foi aceito (assinatura válida). Se o código de assinatura estiver trocado, aparece recusa e eu aviso na hora.

## Detalhes técnicos

- Nada de código muda: `stripe-create-checkout`, `stripe-webhook` e `stripe-checkout-status` já foram reimplantadas e leem a chave e os preços novos.
- Verificação do webhook: `supabase--edge_function_logs` de `stripe-webhook` procurando `invalid signature` versus eventos gravados em `stripe_events`.
- Levantamento dos assinantes recorrentes: consulta em `stripe_orders` com `subscription_id` não nulo e `status` pago/ativo, cruzando `roleta_licenses` por `license_id`.
- Manutenção de acesso: só ajuste de `expires_at` na licença até o `current_period_end` já pago; nenhuma criação de licença nova, nenhum plano alterado.
- Fora do escopo: Cakto e todo o fluxo Brasil, preços, painel admin, motor de sinais, Aviator/Mines/BacBo.
