# Chance de acerto exata (sem variação aleatória)

## Causa confirmada
`src/lib/roletaAnalysis.ts` → `computeConfidence()` soma uma variação aleatória de ±0,8% ao valor real:

```ts
const jitter = Math.random() * 1.6 - 0.8; // ±0.8%
```

Com 2 números, a chance real em 1 entrada é **2/37 ≈ 5,4%**, mas o sorteio pode exibir até 6,2% ou tão baixo quanto 4,6% — por isso apareceu 5,8% na demonstração. A mesma variação existe em `flatBetWindow()` (estimativa linear da janela) e na edge function `roleta-premium-signal` (que ainda tem também o piso antigo de 20%).

## Mudanças

### 1. `src/lib/roletaAnalysis.ts`
- `computeConfidence()`: remover o jitter; exibir o valor matemático exato `1 − (1 − k/37)^tentativas` (arredondado a 1 casa). Exemplos: 1 número → 2,7%; 2 números → 5,4%; 2 números em 3 tentativas → 15,4%.
- `flatBetWindow()`: remover o jitter da chance real e da chance linear (2 números × 17 tentativas ≈ 91,9% linear, exato).
- Manter teto de 99,1% e piso de 0,1% (nunca exibir 0,0%).

### 2. `supabase/functions/roleta-premium-signal/index.ts`
- Mesma correção no `computeConfidence` server-side: remover jitter **e** o piso antigo de 20% (ficou para trás na correção anterior), mantendo teto de 99,1% e piso de 0,1%.
- Reimplantar a função.

### 3. Testes (`src/test/roletaConfidence.test.ts`, `src/test/roletaFlatWindow.test.ts`)
- Trocar as faixas com margem de jitter por valores exatos: `computeConfidence(1,1) === 2.7`, `computeConfidence(2,1) === 5.4`, etc.

## Fora de escopo
- Sem mudança de layout, rótulos, licenças ou outros módulos. Nenhuma publicação neste turno.

## Validação
- `npx tsgo --noEmit`, Vitest e build.
- Conferir no preview: 2 números selecionados → gauge mostra exatamente 5,4%.
