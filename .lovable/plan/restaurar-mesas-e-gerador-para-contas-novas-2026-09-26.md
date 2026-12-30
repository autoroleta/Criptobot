# Restaurar mesas e gerador para contas novas

## Objetivo
Garantir que uma conta recém-criada veja imediatamente as mesas Demo disponíveis e consiga ligar o gerador de estratégias sem precisar recarregar ou esperar.

## Implementação
- Recarregar o catálogo quando a sessão autenticada terminar de iniciar ou mudar, evitando que a primeira consulta anônima deixe a lista vazia.
- Preservar os filtros atuais: mostrar somente mesas com feed comprovado, ativas no Demo e sem Bac Bo.
- Manter os geradores, estratégias e dados isolados por usuário; nenhuma regra do modo Real será alterada.
- Mostrar um estado claro caso realmente não exista nenhuma mesa disponível, em vez de uma área vazia.

## Validação
- Entrar como a nova conta `suporte@autoroleta.com.br` e confirmar que as três mesas Demo comprovadas aparecem.
- Selecionar uma mesa e ligar o gerador, confirmando a criação do gerador e das estratégias dessa conta.
- Conferir que não houve aposta Real e que o projeto continua compilando sem erros.
