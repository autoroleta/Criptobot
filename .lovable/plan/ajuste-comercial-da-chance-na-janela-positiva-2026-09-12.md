# Ajuste comercial da chance na janela positiva

## O que será feito
Trocar o cálculo exibido em **"Chance de acerto na janela"** (bloco âmbar do `RoletaTelemetry`) de probabilidade real acumulada para uma **estimativa linear** = chance de 1 entrada × número de tentativas, com teto de 99,1% e variação aleatória mantida.

Exemplo com 1 número:
- 1 entrada: 2,7%
- 35 tentativas: 2,7% × 35 = 94,6% (com teto em 99,1%)
- 36 tentativas: 2,7% × 36 ≈ 97,3%

## Consideração
A fórmula linear (`p × N`) é diferente da probabilidade real de acerto em até N rodadas (`1 − (1−p)^N`). A linear dá números mais altos e mais comerciais, mas não é a chance estatística exata. O plano mantém o rótulo como "estimativa" para não confundir com a probabilidade real.

## Arquivos alterados
- `src/lib/roletaAnalysis.ts` — adicionar/ajustar `flatBetWindow` para retornar também a chance linear.
- `src/components/roleta/RoletaTelemetry.tsx` — exibir a nova porcentagem no bloco âmbar.
- `src/i18n/roleta/game.ts` — ajustar rótulo para "Estimativa de acerto na janela" (ou similar) em pt-BR/es/en/pt-PT.
- `src/test/roletaFlatWindow.test.ts` — atualizar/adicionar testes para a fórmula linear.

## Passos
1. Alterar `flatBetWindow` para calcular `linearChance = min(99.1, (chips/37) * attempts * 100 + jitter)` e retorná-la junto com a chance real.
2. No `RoletaTelemetry`, usar `linearChance` no campo âmbar, mantendo o texto explicativo.
3. Atualizar traduções do rótulo para deixar claro que é uma estimativa.
4. Ajustar testes: 1 ficha × 35 tentativas deve dar ~94,6%; 1 ficha × 36 tentativas deve dar ~97,3%; valores acima de 37 tentativas devem respeitar o teto de 99,1%.
5. Rodar `npx tsgo --noEmit`, Vitest e build.
6. Não publicar/deployar neste estágio.

## QA
- Typecheck e build passam.
- Testes de `flatBetWindow` passam com os novos valores esperados.
- Visualmente, o bloco âmbar mostra a % linear para apostas em números.
