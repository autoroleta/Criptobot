# Catalogador: quantidade de resultados + todas as mesas

## O que muda

1. **Campo "Quantos resultados quero ver"**
   - No topo do painel do Catalogador, um seletor rápido (50 / 100 / 200 / 500 / 1000) mais um campo numérico livre (mínimo 10, máximo 1000).
   - O valor escolhido passa a controlar tanto a busca no banco quanto a quantidade de bolinhas exibidas e todas as estatísticas (cores, dúzias, colunas, quentes/frios). Hoje o painel busca no máximo 200 e mostra só 60.
   - A escolha fica salva no navegador, então volta igual na próxima visita.

2. **Todas as mesas que estão enviando dados**
   - A lista de mesas já é carregada direto do banco, e neste momento há **25 mesas ativas** recebendo resultados (Speed Roulette 1 e 2, Speed Auto Roulette, American Roulette, Roulette Espanol, Auto Roulette, Vip Roulette, Roulette Azure, Roleta Brasileira, French Roulette, Roulette Ruby, Lucky 6, Mega Roulette Brasileira, Auto Mega Roulette, Roulette Macao, Power Up, Roulette Green, Mega Roulette, Mega Roulette 3000, Vip Auto Roulette, Roulette Fortune, Immersive Roulette Deluxe, Immersive Roulette, Prive Lounge Roulette Deluxe, Prive Lounge Roulette).
   - Para que todas fiquem realmente fáceis de achar, o seletor ganha: campo de busca por nome, exibição do total de resultados e do horário do último, indicador verde de "ao vivo" (dado nos últimos 2 minutos) e a lista aberta por padrão quando ainda não há mesa escolhida.
   - Nomes exibidos de forma legível (sem sublinhados), ordenados pelas mais ativas.

## Detalhes técnicos

- `useRoletaResults(tableId, limit)` passa a aceitar um limite (padrão 200) usado no `select` inicial, no polling e no corte do buffer em tempo real.
- `RoletaCatalogador.tsx` recebe o estado `limit` (persistido em `localStorage`), o campo de busca das mesas e usa `results` inteiro nas estatísticas e na grade de bolinhas.
- Alterações restritas ao módulo admin da Roleta; nenhuma outra tela é tocada.
