# Compra pela Stripe some e cadastro de Portugal não funciona

## O que eu confirmei

- A compra da Monica **está registrada e paga** (mensal, R$ 97, 15/09 às 15:53, mercado PT). Ela não sumiu.
- A compra chegou **sem telefone**: o checkout da Stripe não pede telefone e os dados do cliente vieram com telefone vazio.
- Sem telefone e sem conta criada, o sistema **não cria a licença** de propósito (para não liberar acesso para a pessoa errada). Por isso a compra dela não apareceu em lugar nenhum como acesso liberado.
- O cadastro só aceita telefone brasileiro: o número é padronizado como se fosse do Brasil (tira o 55, força 9 dígitos, corta em 11). Um número de Portugal (+351 9XX XXX XXX) é cortado e vira um número inválido — por isso ela não consegue criar a conta nem entrar depois.

## Correção em quatro partes

### 1. Resolver a Monica agora
Criar a licença mensal ativa dela, com o e-mail da compra (monica1976mendes@gmail.com), válida por 30 dias a partir do pagamento, e ligar a licença ao pedido da Stripe. Quando ela criar a conta usando esse mesmo e-mail, o acesso entra sozinho (a ligação por e-mail já existe e funciona).

### 2. Aceitar telefone de outros países no cadastro e no login
- Campo de telefone ganha um seletor de país (código +55, +351 e os principais), já vindo escolhido de acordo com o país/idioma da pessoa.
- Brasil continua exatamente como é hoje — nenhuma conta brasileira existente é afetada.
- Para os outros países o número é guardado com o código do país na frente, sem cortes e sem inventar o nono dígito.
- Login, recuperação de senha e criação de conta passam a usar a mesma regra, para o número achar sempre a mesma conta.

### 3. Pedir o telefone no checkout da Stripe
Ligar a coleta de telefone no pagamento. Assim toda compra futura já chega com o número e a licença é criada automaticamente.

### 4. Não deixar mais nenhuma compra paga ficar invisível
Quando o pagamento vier com e-mail real mas sem telefone, registrar a licença pelo e-mail (em vez de simplesmente não criar nada). O acesso continua só sendo liberado para quem entrar com aquele mesmo e-mail.

## Detalhes técnicos

- `src/lib/phone.ts`: novas funções `normalizePhoneIntl` / `phoneVariantsIntl` (Brasil mantém a lógica atual; demais países guardam dígitos com DDI, 8–15 dígitos). `normalizePhone`/`phoneVariants` atuais ficam intactas para não mexer no que já roda.
- `supabase/functions/_shared/phone.ts`: mesma lógica espelhada para as edges de login/suporte/webhook.
- UI: `RoletaRegisterModal.tsx`, `RoletaPhoneGateModal.tsx` e a modal de login ganham o seletor de DDI (padrão pelo `market`/`locale` já existente em `useGeoPricing`/i18n); validação por país; `formatPhoneBR` só para +55.
- `useRoletaLicense.ts`: `registerWithPhone`/`login`/reset passam a usar `normalizePhoneIntl` para montar o e-mail virtual `{digits}@roleta.app`; contas brasileiras geram exatamente a mesma string de hoje.
- `stripe-create-checkout`: `phone_number_collection: { enabled: true }`.
- `stripe-webhook` (`activateLicense`): quando não há `auth_user_id` nem telefone mas há e-mail real, criar a licença com `email` preenchido e `phone: 'sem-telefone'`, mantendo o bloqueio atual quando não há nenhum identificador confiável.
- SQL pontual para a licença da Monica + `license_id` no pedido.

## Fora do escopo
Cakto e fluxo Brasil, preços, painel admin, motor de sinais, Aviator/Mines/BacBo e demais páginas.
