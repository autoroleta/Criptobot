# Catalogador admin: todas as 24 roletas com seletor

## Objetivo
No painel admin (aba Catalogador), mostrar **todas as 24 roletas** que enviam dados para a tabela `roleta_resultados`, com um seletor para escolher qual roleta analisar.

## Estado atual
- `src/components/admin/RoletaCatalogador.tsx` exibe apenas as 6 mesas do objeto `CASINOS` (as mesmas do seletor público de /roleta).
- O banco já recebe dados de **24 roletas distintas** (confirmado por consulta): Speed_Roulette_1, Speed_Roulette_2, Speed_Auto_Roulette_Prag, Roulette_Espanol, American_Roulette, Auto_Roulette_Prag, Roulette_Azure, Vip_Roulette, Roleta_Brasileira, Roulette_Ruby, Lucky_6_Roulette, Mega_Roulette_Brasileira, Auto_Mega_Roulette, Mega_Roulette, Roulette_Macao, French_Roulette, Roulette_Green, Power_Up_Roulette, Vip_Auto_Roulette, Mega_Roulette_3000, Roulette_Fortune, Immersive_Roulette_Deluxe, Prive_Lounge_Roulette, Prive_Lounge_Roulette_Deluxe.

## O que muda
1. **Lista de roletas dinâmica**: no `RoletaCatalogador.tsx`, buscar as roletas distintas do banco (coluna `roleta` de `roleta_resultados`) com contagem de resultados e horário do último resultado, em vez de usar o array fixo `CASINOS`.
2. **Seletor com as 24 roletas**: manter o grid de botões (ou migrar para um `Select` + grid, conforme encaixe visual) listando todas as roletas com nome, total de resultados e indicador de atividade recente. Ao clicar, carrega a análise daquela roleta.
3. **Análise reutilizada**: o painel de últimos resultados, cor/paridade, dúzias/metades, colunas, quentes e frios continua igual — apenas alimentado pela roleta selecionada (o hook `useRoletaResults` já aceita qualquer `tableId`).
4. **Atualização em tempo real**: a assinatura realtime e o polling já existentes no hook continuam valendo; a lista de roletas é recarregada periodicamente para refletir contagens e novas mesas que surgirem.

## Não muda
- Página pública /roleta (seletor do usuário continua com as 6 mesas mapeadas).
- Nenhuma outra aba do admin, banco de dados ou edge functions.

## Detalhes técnicos
- Nova consulta `SELECT roleta, count(*), max(created_at)` via Supabase (group by no cliente a partir de RPC simples ou query agregada via `.rpc`/fetch de distintos). Se necessário, criar uma view/RPC `get_roleta_tables()` com grant para `authenticated` para retornar as 24 mesas com totais.
- Componente alterado: apenas `src/components/admin/RoletaCatalogador.tsx` (+ possível pequeno hook `useRoletaTables.ts`).
