# Bônus Gerenci.App também na liberação manual de licença vitalícia

## Estado atual (confirmado no código)
- O bônus de 30 dias do Gerenci.App só é enfileirado pelos webhooks **Cakto** e **Stripe**, quando `status = paid` e `plan = vitalicio` (`cakto-webhook/index.ts`, `stripe-webhook/index.ts` → `_shared/gerenciBonus.ts`).
- A ativação manual pelo admin (`RoletaLicenseManager.tsx` → `roleta-activate-license-v2` + `recordManualOrder`) **não** enfileira o bônus — ou seja, hoje a resposta à sua pergunta é: **não**, o Gerenci.App não é notificado e o e-mail não é disparado nesse caminho.

## O que será feito
1. **Enfileirar o bônus na ativação manual de plano vitalício**
   - Após ativação manual bem-sucedida de licença `vitalicio` em `RoletaLicenseManager.tsx`, chamar uma ação segura (via `roleta-activate-license-v2` ou nova função admin-only) que insere na fila `gerenci_bonus_deliveries` com `source_provider = 'manual'` e `source_order_id` derivado do `license_id` (idempotente — reativar a mesma licença não duplica).
   - O e-mail do cliente sai de `roleta_licenses.email`; se não houver e-mail real, o item fica como `failed_missing_email` visível no painel da fila (admin pode corrigir o e-mail e reenviar).
2. **Ajuste mínimo no helper compartilhado**
   - `_shared/gerenciBonus.ts`: aceitar `'manual'` em `sourceProvider`.
3. **Painel**
   - A fila existente (`GerenciBonusQueue.tsx`) já exibe os itens; sem mudança de layout, apenas os itens manuais passam a aparecer com origem "manual".
4. **Sem alterações** em preços, Cakto/Stripe, licenças automáticas ou outras páginas. E-mail de aviso continua sendo enviado pelo lado do Gerenci.App ao receber o POST.

## Validação
- Typecheck/build.
- Teste ponta a ponta com item fictício seguro na fila (provider manual), confirmando `delivered`, e remoção dos dados de teste.
- Confirmar que reativar a mesma licença não duplica a concessão.
