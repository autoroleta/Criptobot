# Simulação de valores não aparece nas jogadas de hoje

## O que está acontecendo

Confirmei no banco: as jogadas de hoje da conta 34988396676 estão gravadas corretamente, com tipo de aposta ("10 números frios + 1 Vizinho"), 30 fichas e resultado green.

O problema está na tela, não nos dados. Quando o resultado sai durante a sessão, o app adiciona a jogada na lista de desempenho com apenas mesa, números, resultado e tentativa — sem o tipo de aposta e sem a quantidade de fichas. A simulação de ganhos só calcula jogadas que tenham esses dois dados, então ela ignora as jogadas do dia: aparece a contagem de Greens, mas "Apostado", "Retorno" e "Lucro" ficam zerados.

Ao recarregar a página os dados completos vêm do banco e os valores aparecem — por isso o efeito só atinge as jogadas recém-feitas.

## Correção

- Ao registrar o resultado na hora, incluir também tipo de aposta, rótulo, quantidade de fichas e confiança — os mesmos dados já enviados ao banco.
- Aplicar o mesmo no BacBo, que hoje também entra na lista sem o tipo de aposta.
- Nada muda no cálculo da simulação, nas gravações do banco, em licenças, pagamentos ou em outras telas.

## Detalhes técnicos

- `src/pages/Roleta.tsx`: nas duas chamadas de `history.addEntry` (roleta e BacBo), passar `betArea`, `betLabel`, `chipCount` e `confidence` com os mesmos valores usados em `history.startPlay`.
- Nenhuma mudança em `useRoletaHistory.ts` (o tipo `RoletaHistoryEntry` já aceita esses campos) nem em `roletaProfitSim.ts`.

## Validação

- `npx tsgo --noEmit`, testes e build.
- Conferir no preview que, logo após um Green, "Apostado/Retorno/Lucro" já aparecem no filtro "Hoje".
