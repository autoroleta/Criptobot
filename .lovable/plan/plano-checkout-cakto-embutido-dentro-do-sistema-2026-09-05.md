# Plano: Checkout Cakto embutido dentro do sistema

## Objetivo
Ao clicar em qualquer plano (tela de bloqueio do teste grátis, modal de planos, chat de vendas), o pagamento da Cakto abre **dentro do próprio sistema**, sem sair da página.

## Como vai funcionar
Criar um componente único `CaktoCheckoutModal` usado em todos os pontos de venda da Roleta:

1. Clique no plano → abre um modal em tela cheia (fundo escuro transparente, sistema visível atrás) com o checkout da Cakto carregado **em um iframe** dentro do modal.
2. Dentro do modal: cabeçalho com nome do plano + preço, área do checkout ocupando quase toda a tela, botão fechar (X) e aviso "Pagamento seguro via Cakto".
3. Detecção de bloqueio: muitos checkouts (incluindo possivelmente a Cakto) enviam cabeçalho `X-Frame-Options` que impede iframe. Nesse caso o iframe fica em branco — o modal detecta falha de carregamento e oferece automaticamente o **popup centralizado 420x750** (padrão já usado nos links CashBet) como plano B, mantendo o usuário na página.

## Onde será aplicado
- `RoletaTrialLock.tsx` (tela "teste grátis acabou") — clique no plano abre o modal embutido
- `RoletaSubscriptionModal.tsx` — botão COMPRAR AGORA abre o modal embutido em vez de `window.open`
- `RoletaSalesChat.tsx` — compra pelo chat também usa o modal embutido

## Pontos de atenção
- Se a Cakto bloquear iframe (provável, é comum em gateways de pagamento), a experiência embutida real só será 100% possível via **API da Cakto** (gerar o PIX dentro do nosso sistema usando a chave de API da sua conta Cakto). Isso seria uma etapa 2, caso você queira — exigiria a chave de API da Cakto salva como secret.
- O popup 420x750 continua sendo o fallback garantido e já provado no projeto.

## Detalhes técnicos
- Novo componente isolado: `src/components/roleta/CaktoCheckoutModal.tsx`
- Ajustes pontuais nos 3 arquivos de venda listados acima para trocar `window.open` pelo modal
- Nenhuma alteração em tabelas, webhook ou outras páginas
- Detecção de falha do iframe: listener de erro/timeout + checagem de conteúdo vazio
