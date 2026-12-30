# Plano: usar a mesa Evolution Immersive_Roulette

## Contexto confirmado

- A mesa `Immersive_Roulette` (Evolution) está chegando no banco — ~20 resultados até agora, fluxo recente (último às 13:57).
- Hoje o seletor "Roleta Imersiva" do app aponta para `Immersive_Roulette_Deluxe` (Pragmatic), que tem 1.550 resultados e nome do croupier.

## Mudanças

1. **Seletor público** (`src/components/roleta/RoletaWheel.tsx`): trocar o `tableId` da opção "Roleta Imersiva" de `Immersive_Roulette_Deluxe` para `Immersive_Roulette` (Evolution, dados reais confirmados por você).
2. **Catalogador do admin**: nenhuma alteração necessária — `Immersive_Roulette` já aparece automaticamente na lista de mesas.
3. **Comportamento esperado**: com poucos resultados no histórico (menos de 5), o app usa o modo simulado até a mesa acumular dados; depois passa a analisar os resultados reais da Evolution, com atualização em tempo real.

## Detalhes técnicos

- Único arquivo alterado: `src/components/roleta/RoletaWheel.tsx` (campo `tableId` no objeto `CASINOS`).
- A mesa Evolution não envia nome do croupier nem foto (campos vazios) — a animação do scanner cai no texto padrão quando não houver croupier.
