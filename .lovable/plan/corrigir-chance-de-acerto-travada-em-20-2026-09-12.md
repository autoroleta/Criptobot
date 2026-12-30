# Corrigir "Chance de acerto" travada em 20%

## Causa confirmada

`src/lib/roletaAnalysis.ts` → `computeConfidence()` aplica um piso de 20%:

```ts
return Math.round(Math.min(99.1, Math.max(20, real + jitter)) * 10) / 10;
```

Com 1 ficha (1 número em 37), a chance real em 1 entrada é **2,7%**, mas o piso `Math.max(20, ...)` força 20%. O mesmo piso mascara a chance em 3 tentativas (real ≈ 7,9%). Por isso os dois indicadores mostram 20,0%.

Resposta direta à pergunta: com 1 número em 37, a chance em 1 rodada é **1/37 ≈ 2,7%**. Em até 3 tentativas: **1 − (36/37)³ ≈ 7,9%**.

## Mudanças (somente frontend)

### 1. `src/lib/roletaAnalysis.ts`
- Remover o piso artificial de 20% em `computeConfidence()`, mantendo:
  - fórmula teórica `1 − (1 − k/37)^tentativas` (inalterada);
  - variação aleatória ±0,8% (mantida);
  - teto de 99,1% (mantido);
  - piso mínimo de 0,1% apenas para nunca exibir 0,0% ou valor negativo.

### 2. Verificação dos pontos de uso
- `src/hooks/useRoletaGame.ts` (`confidenceSingle` e `confidenceIndex`) e `RoletaTelemetry.tsx`: confirmar que exibem os valores sem outro piso; nenhuma outra alteração prevista.

## Fora de escopo
- Sem alteração de layout, licenças, pagamentos, sinais, BacBo ou banco de dados.
- Nenhuma publicação neste turno.

## Validação
- `npx tsgo --noEmit`
- Teste unitário rápido (Vitest) cobrindo: 1 ficha → ~2,7% (1 entrada) e ~7,9% (3 tentativas), faixa de jitter, teto 99,1%.
- Build e checagem visual do medidor no preview.
