# Corrigir simulação de lucro da IA de Ausência

## Diagnóstico confirmado (dados reais)

Consulta em `roleta_signal_history` mostrou que jogadas gravadas com `bet_area = 'ia_ausencia'` carregam rótulos variados:

- "Predição Neural Pro" com 10, 14 ou 30 fichas (jogadas da IA Neural gravadas com a área errada ou rótulo genérico)
- "Números 1, 7, 15 e 27" com 4 fichas
- "10 Atrasados + 1 Vizinho" / "10 Números em Ausência" com 30 fichas

Hoje `areaFromLabel()` não reconhece nenhum desses rótulos e o simulador cai no perfil fixo de 24 fichas da IA de Ausência. Resultado: uma jogada real de 10 fichas é simulada como se apostasse 24 fichas com progressão — o custo infla e o agregado fica muito negativo, exatamente o absurdo apontado (ex.: Red de 10 fichas calculado como -R$2.850 em vez de -R$100).

Além disso, no perfil atual da IA de Ausência (24 fichas, gale 1,5x), um Green na 2ª ou 3ª tentativa fecha negativo (-R$150 / -R$825 com ficha de R$25), porque 1,5x não cobre 24 casas. A regra correta informada: **green da IA de Ausência = +R$300 por operação (ficha R$25); red = -R$2.850 (24 fichas x 1x/1,5x/2,25x)**. Com 23 greens e 2 reds: 23 x 300 - 2 x 2.850 = +R$1.200.

## Correções (somente `src/lib/roletaProfitSim.ts` + testes)

1. **Reconhecer rótulos reais** em `areaFromLabel()`:
   - "número", "predição", "neural", "atrasado", "vizinho" -> resolver pelo perfil de números usando o `chip_count` real da jogada (não o perfil de 24 fichas).
2. **Fallback seguro**: quando a IA (`ia_neural`/`ia_ausencia`) tiver rótulo não reconhecido, usar o `chip_count` gravado como quantidade de fichas — nunca assumir 24 fichas sem evidência.
3. **Regra explícita da IA de Ausência** (apenas para jogadas genuínas de ausência — rótulo de atrasados/ausência ou 24+ fichas):
   - Green (qualquer tentativa): retorno 36x a ficha vencedora contra custo de 24 fichas da 1ª tentativa -> lucro de +12 fichas (+R$300 com ficha de R$25).
   - Red: consome as 3 tentativas com progressão 1x / 1,5x / 2,25x -> -114 fichas (-R$2.850 com ficha de R$25).
4. **Testes** em `src/test/roletaProfitSim.test.ts`:
   - 23 greens + 2 reds de ausência com ficha 25 = +R$1.200.
   - Jogada "Predição Neural Pro" com 10 fichas não é mais simulada como 24 fichas.
   - "Números 1, 7, 15 e 27" com 4 fichas usa 4 fichas.

## Fora de escopo

- Não altera pagamentos, licenças, Cakto/Stripe, telas fora do painel de assertividade/desempenho.
- Não publica em produção.
- Não altera dados históricos gravados (apenas o cálculo de exibição).

## QA

- `npx tsgo --noEmit`, testes do simulador e build.
