# Migração para o vitalício pagando só a diferença

## Regras acordadas
- Desconto integral: quem pagou mensal paga a diferença até o vitalício; quem pagou anual paga a diferença do anual.
- Só pode migrar quem tem licença paga **ativa** e com **no máximo 50% do período já usado**.
  - Mensal (30 dias): até 15 dias de uso.
  - Anual (365 dias): até 182 dias de uso.
- Passou de 50%: não mostra a migração e explica que nesse caso é uma nova compra do vitalício.
- Vale só para o Brasil (Cakto). Nada muda no internacional/Stripe.

## O que você precisa criar na Cakto
Duas ofertas novas do IA Roleta:
1. "Upgrade mensal → vitalício" (valor = vitalício menos o mensal).
2. "Upgrade anual → vitalício" (valor = vitalício menos o anual).

Me passe os dois links; eu cadastro cada um ligado ao plano de origem.

## Como o usuário vai ver
- Dentro do sistema, quem for elegível vê um card "Migrar para o vitalício" com o valor da diferença, quanto do plano atual já foi usado e o botão de pagamento.
- Quem não for elegível simplesmente não vê o card (sem mensagem de recusa exposta publicamente); em quem já passou de 50%, aparece a oferta normal do vitalício.

## Como evitar liberar barato para quem não tem direito
A elegibilidade nunca é decidida pelo navegador. São duas travas independentes:

1. **Na hora de mostrar/abrir o checkout**: só com usuário logado; o servidor consulta a licença dele e decide.
2. **Na hora de receber o pagamento**: ao chegar um pagamento de oferta de upgrade, o sistema confere de novo se aquela pessoa (telefone/e-mail do pedido) tinha, no momento da compra, licença paga ativa do plano correspondente dentro dos 50%. Só então converte para vitalício. Se não conferir, o pagamento é registrado como "revisão manual" no financeiro, sem liberar vitalício, e você decide no painel.

## Detalhes técnicos

### Dados
- Inserir em `cakto_products` (produto `roleta`) dois planos novos: `upgrade_mensal` e `upgrade_anual`, com `checkout_url` e `price` informados por você (dados, não schema).
- Nenhuma alteração de schema obrigatória. Em `cakto_orders` o pedido de upgrade fica com `plan = upgrade_mensal|upgrade_anual`, `notes` com o motivo quando cair em revisão e `status = pending_review` nesse caso.

### Backend
- Nova edge function `roleta-upgrade-quote` (exige sessão):
  - resolve a licença por `auth_user_id` e, em fallback, telefone da conta;
  - valida `status` ativo, `plan ∈ {mensal, anual}`, `expires_at` no futuro e uso ≤ 50% (`activated_at`/`expires_at`);
  - retorna `{ eligible, fromPlan, usedPercent, price, checkoutUrl }`, sem expor dados de terceiros.
- `cakto-webhook`: reconhecer os planos de upgrade e, antes de conceder, repetir a checagem de elegibilidade pelo telefone/e-mail do pedido. Se aprovado, ativa `vitalicio` no mesmo caminho atual (incluindo o bônus Gerenci.App já existente). Se reprovado, grava `pending_review` e não toca na licença.
- Idempotência mantida pelo `dedupe_key` atual.

### Frontend (mínimo e isolado)
- Novo hook `useRoletaUpgrade` chamando a função acima.
- Novo card de upgrade exibido apenas quando `eligible`, reaproveitando o checkout Cakto embutido já usado hoje.
- Traduções pt-BR/es/en/pt-PT das poucas frases novas.
- Sem mexer em preços atuais, licenças, Stripe, idiomas, geo-routing ou outras páginas.

### Painel admin
- Filtro no financeiro para `pending_review`, para você ver upgrades pagos sem elegibilidade comprovada e decidir manualmente.

## Validação
- Typecheck, testes e build.
- Testes de elegibilidade: mensal com 10 dias usados (aprova), mensal com 20 dias (recusa), anual com 300 dias (recusa), sem licença (recusa), licença vencida (recusa), trial (recusa).
- Simulação de webhook de upgrade sem licença válida → nenhum vitalício liberado.
- Dados de teste removidos ao final. Sem publicar nada sem sua ordem.
