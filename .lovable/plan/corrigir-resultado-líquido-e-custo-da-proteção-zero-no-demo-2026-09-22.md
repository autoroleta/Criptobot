# Corrigir resultado líquido e custo da proteção zero no demo

## Objetivo
Corrigir somente o cálculo e a apresentação financeira do modo demo, sem alterar pagamentos brutos, sequência de gales, ciclos, liquidação ou carteira única.

## Alterações
1. Atualizar a liquidação demo para classificar cada tentativa pelo lucro líquido: `green` acima de zero, `draw` em zero e `red` abaixo de zero.
2. Tornar o pagamento explícito por chave: 36× para números e zero, 3× para dúzias/colunas, 2× para externas simples; chaves desconhecidas não pagam e geram um evento de erro.
3. Usar como proteção zero padrão 10% da ficha principal, com mínimo de R$ 0,10, mantendo qualquer `zero_stake` configurado pelo usuário.
4. Atualizar os registros das fases e o relatório agregado para encerrar e contabilizar empates sem tratá-los como acerto ou perda.
5. Atualizar o painel para exibir badge “Empate”, filtro correspondente, custo real da proteção zero, exposição total completa e anotação da proteção no valor em jogo.
6. Adicionar testes do agrupamento no painel e um teste transacional com rollback cobrindo pagamentos, lucro líquido, empate, proteção padrão, proteção configurada e chave inválida.

## Detalhes técnicos
- O placar contará empate em “Operações hoje”; “Acertos” contará apenas lucro positivo; a taxa será acertos ÷ todas as operações finalizadas.
- O total apostado continuará sendo a soma das fichas principais mais a ficha separada do zero.
- Os registros históricos incorretos não serão reescritos, evitando alterar a carteira e resultados já liquidados; a validação de `green` com prejuízo será feita sobre novas execuções e pelo teste rollback-only.

## Validação
- Executar o teste transacional no banco sem persistir dados simulados.
- Confirmar que não há nova execução `green` com lucro negativo.
- Validar coluna simples + proteção padrão, zero vencedor, empate e chave desconhecida.
- Executar testes do painel e conferir a tela em desktop e smartphone.
