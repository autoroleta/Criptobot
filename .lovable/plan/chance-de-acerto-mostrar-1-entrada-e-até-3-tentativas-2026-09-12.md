# Chance de acerto: mostrar 1 entrada e até 3 tentativas

## Situação atual

A "chance de acerto" mostrada hoje é teórica: parte de quantos números a operação escolhida cobre e já assume 3 tentativas, com uma pequena variação aleatória de ±0,8%. Ela considera o tipo de operação, mas não os resultados reais da mesa.

## O que muda

Manter exatamente o mesmo cálculo teórico, mas exibir dois valores em vez de um:

- Chance em 1 entrada (uma única rodada)
- Chance em até 3 tentativas

A variação aleatória de ±0,8% continua como está.

Exemplo com uma operação que cobre 24 números:
- 1 entrada: ~64,9%
- até 3 tentativas: ~95,7%

## Onde aparece

- Telemetria da roleta (medidor de chance de acerto)
- Bloco do sinal, onde hoje aparece "Chance de acerto:"
- Textos traduzidos para es, pt-PT e en

## Detalhes técnicos

- `src/lib/roletaAnalysis.ts` e `src/hooks/useRoletaGame.ts`: manter `computeConfidence(covered, attempts)` como está e passar a calcular também o valor com `attempts = 1`.
- Estado do jogo (`RoletaGameState`): adicionar `confidenceSingle` ao lado do `confidenceIndex` existente; nada é removido, para não afetar gravação de jogadas nem o histórico.
- `src/pages/Roleta.tsx`: repassar o novo valor aos componentes de telemetria e do sinal. Continua gravando `confidence` como hoje (3 tentativas), preservando os relatórios de desempenho.
- `src/components/roleta/RoletaTelemetry.tsx` e o painel do sinal: gauge principal permanece com o valor de 3 tentativas; adicionar a linha secundária com o valor de 1 entrada.
- `src/i18n/roleta/game.ts`: novas chaves "Em 1 entrada" e "Em até 3 tentativas" com traduções.
- BacBo, Aviator e Mines não são tocados.

## Validação

- Typecheck e build.
- Conferir a tela da roleta no preview com os dois valores visíveis em mobile e desktop.
- Sem publicação/deploy.
