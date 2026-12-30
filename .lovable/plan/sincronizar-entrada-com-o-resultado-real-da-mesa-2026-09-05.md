# Sincronizar entrada com o resultado real da mesa

Objetivo: a animação de análise não termina mais no tempo fixo — ela fica rodando até a mesa sortear um número novo. Quando o número sai, a animação encerra, o sinal aparece e o aviso diz "Aposte agora, após o número X" (X = o número que acabou de sair).

## O que muda para o usuário

1. **Animação esperando a mesa**
   Ao clicar em JOGAR, a animação roda normalmente. Se as etapas do terminal terminarem antes de sair um número novo, ela entra em modo de espera: roleta girando, barra de progresso quase cheia (95%) e a linha "Aguardando próximo resultado da mesa…" pulsando. Não encerra sozinha.

2. **Resultado saiu → animação encerra**
   Assim que um número novo chega da mesa selecionada (realtime), a animação conclui na hora (flash verde, "SINAL GERADO!") e o sinal aparece.

3. **Aviso claro de quando entrar**
   O painel do sinal mostra: "Aposte AGORA, após o número X" — onde X é exatamente o número que saiu e disparou o encerramento, destacado com a cor real (vermelho/preto/verde). A contagem de tentativas (1/3, 2/3, 3/3) passa a contar a partir da rodada seguinte a esse número, sem mudanças.

4. **Mesa parada (segurança)**
   Se nenhum número novo chegar em 90 segundos, a animação encerra mesmo assim (sinal com os dados disponíveis) para o usuário nunca ficar travado.

## Detalhes técnicos

- `useRoletaGame.startAnalysis` passa a guardar o id do resultado mais recente no clique (`triggerBaselineRef`), exposto para a página.
- `Roleta.tsx`: um `useEffect` observa `liveResults`; se `gameState.showHackingAnimation` estiver ativo e chegar um resultado com id diferente do baseline (ou um timeout de 90s estourar), chama `completeHackingAnimation`.
- `RoletaHackingOverlay` recebe nova prop `waitingForResult: boolean`. Quando as etapas terminam e `waitingForResult` é true, não chama `onComplete`: mostra a linha "Aguardando próximo resultado da mesa…", trava a barra em ~95% e mantém roleta/logs rodando. Quando a prop vira false (gatilho disparou), roda o flash verde e chama `onComplete` (duração extra ~400ms).
- O número-gatilho já é capturado automaticamente pelo `useSignalTracker` (baseline = `results[0]` no momento em que o sinal é emitido = o número que acabou de sair). `RoletaSignalTracker` ganha o texto novo: "Aposte AGORA, após o número X" com a bolinha colorida do número de referência, substituindo "Aposte a partir da PRÓXIMA rodada".
- Fallback existente (mesa com menos de 5 resultados) continua igual — nesse caso a animação encerra no tempo normal.
- Escopo restrito a `/roleta`: `useRoletaGame.ts`, `Roleta.tsx`, `RoletaHackingOverlay.tsx`, `RoletaSignalTracker.tsx`. Nenhuma mudança de banco.
