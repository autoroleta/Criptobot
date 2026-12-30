# Animação de análise com tempo fixo (máx. 11s)

Objetivo: a animação de análise da Roleta volta a ter duração fixa — no máximo 11 segundos — e libera o sinal assim que termina, sem esperar sair um número novo da mesa.

## O que muda para o usuário

1. **Tempo fixo e previsível**
   Ao clicar em JOGAR, a animação roda suas etapas do terminal e sempre encerra em até 11 segundos, mostrando o sinal em seguida. Nunca mais fica em modo "Aguardando próximo resultado da mesa…".

2. **Sinal liberado sem depender da mesa**
   O sinal aparece ao fim da animação, mesmo se a mesa estiver parada ou sem resultados novos. A contagem de tentativas (1/3, 2/3, 3/3) continua a partir da rodada seguinte, como já é hoje.

3. **Visual mantido**
   Roleta girando, logs, barra de progresso e flash verde final continuam iguais — apenas o ritmo das etapas é ajustado para caber no tempo.

## Detalhes técnicos

- `src/components/roleta/RoletaHackingOverlay.tsx`:
  - Reescalar `STEP_DURATIONS` (hoje somam 14,8s) proporcionalmente para total ≈ 10,4s; com os ~400ms do flash/conclusão, o total fica ≤ 11s. Ajustar `STEP_PROGRESS` continua igual.
  - Remover a prop `waitingForResult`, o `waitingRef`, o travamento em 95% e a linha "Aguardando próximo resultado da mesa…": ao fim das etapas (`stepsDone`), o overlay roda direto o flash verde e chama `onComplete`.
  - Variante BacBo usa o mesmo componente e herda o tempo fixo automaticamente.
- `src/pages/Roleta.tsx`:
  - Remover os estados `awaitingResult`/`resultArrived`, o `analysisBaselineRef`, o efeito que observa `liveResults` como gatilho e o timeout de segurança de 90s.
  - No clique em JOGAR, chamar apenas `startAnalysis()` (mantendo `incrementSignalUsage` e `closeOpenPlay`).
  - Remover a prop `waitingForResult` do uso do overlay.
- `src/hooks/useSignalTracker.ts`: sem mudanças — o número de referência passa a ser o último resultado conhecido no momento em que o sinal é emitido, e as tentativas contam da rodada seguinte.
- Escopo restrito a `/roleta`: apenas os 2 arquivos acima. Nenhuma mudança de banco ou de outras páginas.
