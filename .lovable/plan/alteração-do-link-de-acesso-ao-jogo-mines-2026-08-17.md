# Alteração do link de acesso ao jogo Mines

## O que será feito
- Atualizar o link do botão "JOGAR MINES HACKEADO" no componente `src/components/MinesGrid.tsx` para o novo URL enviado pelo usuário.

## URL atual
`https://cashbet.bet/casino/spribe/znt-mines`

## Novo URL
`https://cashbetbr.bet/cassino/game/5657d1b3efb2f39d138835722dd6296b?name=Mines`

## Escopo
- A troca será feita apenas no link principal de acesso ao jogo no `MinesGrid.tsx`.
- Outros links afins (ex.: `CasinoRanking.tsx`) permanecem inalterados, a menos que solicitado.

## Validação
- Verificar via build que o TypeScript não apresenta erros após a alteração.
