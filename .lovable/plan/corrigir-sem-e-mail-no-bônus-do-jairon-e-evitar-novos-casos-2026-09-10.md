# Corrigir "sem e-mail" no bônus do Jairon (e evitar novos casos)

## O que foi verificado

- A licença do Jairon (87 99606-8604) está ativa como vitalícia, mas o campo de e-mail dessa licença está vazio.
- O e-mail real dele existe no sistema: aparece nas vendas e nos registros de uso como `jaironsantanadasilva7@gmail.com` (há também um cadastro antigo com `...79m@gmail.com`).
- O item do bônus foi criado na fila com origem "manual" e ficou com status "Sem e-mail", pois a liberação manual só olha o e-mail salvo na própria licença.

## O que será feito

1. **Buscar o e-mail em mais lugares na liberação manual**
   Ao ativar manualmente uma licença vitalícia, se a licença não tiver e-mail, procurar automaticamente (nesta ordem) na venda paga mais recente do mesmo telefone, depois nos registros de uso do mesmo telefone. E-mails internos do sistema (`...@roleta.app`) continuam sendo ignorados.
   Quando encontrar, o e-mail também passa a ser gravado na licença, para os próximos avisos.

2. **Permitir corrigir o e-mail direto no painel**
   No bloco "Bônus Gerenci.App" do financeiro, cada item sem e-mail (ou com falha) ganha um campo para digitar/ajustar o e-mail e reenviar. Hoje só existe o botão "Reprocessar", que falha de novo sem e-mail.

3. **Resolver o caso do Jairon agora**
   Preencher o e-mail correto no cadastro dele e no item da fila e reprocessar, confirmando a entrega dos 30 dias no Gerenci.App.

## Detalhes técnicos

- `supabase/functions/roleta-activate-license-v2/index.ts`: fallback de e-mail (cakto_orders paid → roleta_signal_usage), filtro `@roleta.app`, update opcional de `roleta_licenses.email`.
- Nova ação admin-only para atualizar `gerenci_bonus_deliveries.email` + reset de status para `pending` antes do reprocesso (via função existente ou update com RLS admin).
- `src/components/admin/GerenciBonusQueue.tsx`: input de e-mail inline + botão "Salvar e reenviar".
- Sem alterações em Cakto, Stripe, preços, licenças automáticas ou outras páginas.

## Validação

- Typecheck/build.
- Reprocessar o item do Jairon e confirmar `delivered`.
- Confirmar que reativar a mesma licença não duplica o bônus.
