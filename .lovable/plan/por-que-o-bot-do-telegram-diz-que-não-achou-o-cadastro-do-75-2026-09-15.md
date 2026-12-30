# Por que o bot do Telegram diz que não achou o cadastro do (75) 98882-8455

## O cadastro existe

Confirmei no banco:

- Conta criada em 06/09 com o login 75988828455 (e-mail robiynhoo@gmail.com no cadastro do lead).
- Licença **mensal ativa**, já vinculada a essa conta.
- Duas compras pagas registradas no telefone (07/09 e hoje, 15/09 às 17:36).

Ou seja, não é problema de cadastro nem de pagamento.

## A causa

No bot do Telegram, a recuperação de senha procura a conta pedindo ao sistema a **lista de contas**, mas essa lista vem paginada e traz apenas as **50 primeiras** contas cadastradas. Hoje existem **513 contas**, e a dele é a de número **53** — fica de fora da lista por 3 posições. Por isso o bot responde "Nenhuma conta encontrada com esse telefone" mesmo com o cadastro existindo.

É o mesmo tipo de falha já corrigida no webhook de pagamentos, que ainda não tinha sido corrigida no bot.

Há ainda um segundo detalhe: o bot compara o número exatamente como a pessoa digitou. Se ela digitar com o 55 na frente, sem o nono dígito ou com zero antes do DDD, ele também não acha.

## Correção

- Fazer a busca varrer **todas** as contas, não só as 50 primeiras.
- Aceitar as variações comuns do número (com 55, sem o nono dígito, com zero antes do DDD), usando a mesma padronização já usada no resto do sistema.
- Nada muda no restante do bot: mensagens, funil de vendas, envio do código e link de nova senha continuam iguais.

## Detalhes técnicos

- `supabase/functions/roleta-telegram-bot/index.ts`, função `handleResetPhone`: trocar `supabase.auth.admin.listUsers()` (page 1, 50 itens) por varredura paginada (`page`/`perPage: 200`, até esgotar) e casar o e-mail virtual contra `phoneVariants(phone)` de `supabase/functions/_shared/phone.ts`, gravando o código em `password_reset_codes` com o telefone normalizado.
- Sem migração de banco. Nenhuma outra edge function, página ou módulo é alterado.

## Depois de aplicar

Reimplanto a função e confirmo o fluxo `/senha` com esse número. Se quiser, também posso mandar o link de redefinição direto para ele agora.
