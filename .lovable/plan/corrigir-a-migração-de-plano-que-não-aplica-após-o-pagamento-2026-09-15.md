# Corrigir a migração de plano que não aplica após o pagamento

## O que eu verifiquei no sistema

- Nenhum pedido de migração foi registrado até agora: a tabela de vendas não tem **nenhum** pedido com os planos de migração (mensal→vitalício, anual→vitalício, mensal→anual).
- Todos os pedidos reais chegam identificando a oferta (códigos `3gzvpzo`, `iekhybq`, `32cthre`), mas os três produtos de migração cadastrados estão **sem código de oferta preenchido**. Por isso o sistema nunca consegue reconhecer um pagamento como migração.
- Os valores também não ajudam a reconhecer: a Cakto envia o valor com taxa (97,99 / 147,99 / 297,99) e a tabela de valores do sistema não tem 199 nem 149. Quando nada é reconhecido, o pagamento cai no padrão "vitalício".
- Consequências diretas: uma migração paga não passa pela conferência de direito (nunca vira "revisão manual") e uma migração de R$ 97 (mensal→anual) pode ser lida como plano errado.
- Segundo problema confirmado: ao liberar a licença, o sistema procura a conta do comprador apenas entre os **200 primeiros** cadastros, e hoje existem **496 contas**. Quando a conta não é encontrada, a licença é gravada sem vínculo — e, ao entrar, a pessoa continua vendo o plano antigo.
- A ligação automática por telefone só roda quando a pessoa faz login digitando telefone e senha; quem já estava logado e só recarrega a página não passa por ela.

Ainda não é possível afirmar se os pagamentos de migração estão chegando ao sistema, porque não há registro nenhum deles. Confirmar isso é o primeiro passo.

## Plano

### 1. Confirmar a chegada dos pagamentos de migração
- Registrar no histórico toda notificação recebida da Cakto, mesmo a que não for reconhecida, para saber se os pagamentos das três ofertas de migração chegam.
- Se não chegarem, a causa é a configuração de notificação (webhook) nas ofertas novas da Cakto — nesse caso eu aviso exatamente o que precisa ser ligado lá.

### 2. Reconhecer corretamente a oferta de migração
- Preencher o código de oferta dos três produtos de migração, para que cada pagamento seja identificado pela oferta e não pelo valor.
- Aceitar também o valor com taxa (arredondamento e faixa de tolerância) e incluir 199 e 149 na tabela de valores.
- Nunca mais assumir "vitalício" quando a oferta for desconhecida: nesse caso o pagamento entra como **revisão manual**, sem liberar plano indevido.

### 3. Aplicar a migração na conta certa
- Trocar a busca da conta do comprador por uma busca direta pelo e-mail da conta (e pelas variações do telefone), eliminando o limite dos 200 primeiros cadastros.
- Se ainda assim a conta não for encontrada, gravar o pedido como pendente de vínculo e mostrar isso no financeiro, em vez de deixar a licença solta.

### 4. Refletir a mudança sem exigir novo login
- Ao voltar do checkout e ao abrir o sistema com sessão ativa, reconsultar a licença e tentar o vínculo por telefone/e-mail, para que o plano novo apareça sozinho.

### 5. Corrigir quem já pagou
- Levantar os pagamentos das ofertas de migração diretamente na Cakto, conferir um a um contra a regra de migração e aplicar o plano correto nessas contas, registrando o pedido correspondente no financeiro.

## Detalhes técnicos

- `supabase/functions/cakto-webhook/index.ts`: registrar o evento bruto antes de resolver o plano; `resolvePlan` passa a casar por código de oferta (slug do checkout) e por faixa de valor (`Math.round(amount)` com tolerância de taxa); remover o padrão silencioso `vitalicio` (vai para `pending_review`); substituir `findAuthUserId` (hoje `listUsers({page:1, perPage:200})`) por busca por e-mail virtual `{phone}@roleta.app` com as variações de telefone já usadas em `roleta-link-license-v2`.
- Dados: preencher `cakto_products.offer_code` dos planos `upgrade_mensal`, `upgrade_anual` e `upgrade_mensal_anual` com os slugs `68bjtxt`, `awgo2q7` e `jmkpjjt` (ou o `offer.id` real que a Cakto enviar, se diferente).
- `src/hooks/useRoletaLicense.ts`: na restauração de sessão, quando não houver licença ativa vinculada, chamar `roleta-link-license-v2` com o telefone conhecido antes de concluir que não há licença.
- Sem mudanças em Aviator, Mines, BacBo, Stripe, preços, página `/upgrade`, pop-up de migração ou regras de elegibilidade (`_shared/upgradeEligibility.ts` permanece como está).

## Validação
- Simular as três notificações de migração (mensal→vitalício, anual→vitalício, mensal→anual) com valor com taxa e conferir plano concedido, vínculo com a conta e registro no financeiro.
- Simular migração sem direito comprovado e confirmar que fica em revisão manual, sem liberar plano.
- Conferir que quem já está logado passa a ver o plano novo sem refazer login.
- Rodar testes e build. Não publicar sem sua ordem.
