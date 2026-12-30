# Janela de tentativas positivas (flat bet) em números

## Objetivo
Para sinais de números (pagamento 35:1), mostrar quantas rodadas a pessoa pode repetir a mesma aposta, sem gale, e ainda sair no lucro se ganhar em qualquer uma delas — junto com a chance real de acerto dentro dessa janela.

## Matemática (validada)
Número seco paga 35:1 + ficha de volta = retorno de 36× a ficha vencedora. Apostando `f` fichas por rodada, sempre nas mesmas posições:

- Lucro se o GREEN sair na tentativa `n`: `36 − f × n`
- Continua positivo enquanto `n < 36/f` → máximo de tentativas = `floor(35 / f)`
- Chance real de acertar dentro da janela: `1 − (1 − f/37)^n`

Exemplos (corrigindo o exemplo citado: com 1 número são **35** tentativas positivas, não 34 — na 35ª rodada o lucro ainda é +1 ficha):

| Fichas | Tentativas positivas | Chance na janela |
|---|---|---|
| 1 | 35 | ≈ 61,7% |
| 2 | 17 | ≈ 60,0% |
| 4 | 8 | ≈ 59,8% |
| 6 | 5 | ≈ 55,9% |
| 10 (frios30 usa 30) | 3 | ≈ 91,4% (30 fichas) |

## Mudanças (somente frontend)

### 1. `src/lib/roletaAnalysis.ts`
- Nova função pura `flatBetWindow(chips: number): { attempts: number; chance: number } | null`:
  - `attempts = Math.floor(35 / chips)`; `chance = (1 − (1 − chips/37)^attempts) × 100` com o mesmo jitter ±0,8% e limites já usados em `computeConfidence`.
  - Retorna `null` quando `attempts < 1` (ex.: mais de 35 fichas), para o chamador ocultar o bloco.

### 2. `src/hooks/useRoletaGame.ts`
- Calcular `flatWindow` junto ao sinal quando a operação for de números (áreas com pagamento 35:1 por ficha: números exatos/vizinhos e IA de ausência); expor no estado do hook.

### 3. `src/components/roleta/RoletaTelemetry.tsx` + `src/i18n/roleta/game.ts`
- Novo bloco abaixo do selo "Em até 3 tentativas", exibido apenas quando `flatWindow` existir:
  - "Janela positiva: até **X tentativas** repetindo a mesma aposta" + "Chance de acerto na janela: **Y%**"
  - Texto curto, traduzido (pt-BR/es/en/pt-PT), sem promessa de ganho e sem a palavra "ilustrativo".

## Fora de escopo
- Não muda o cálculo de confiança de 1 entrada/3 tentativas, sinais, BacBo, histórico, licenças ou pagamentos.
- Não se aplica a dúzias/colunas/meia mesa (pagamento diferente) — bloco simplesmente não aparece nesses modos.
- Nenhuma publicação neste turno.

## Validação
- `npx tsgo --noEmit`
- Testes Vitest: 1 ficha → 35 tentativas e ~61,7%; 2 → 17; 4 → 8; retorno nulo acima de 35 fichas.
- Build e checagem visual do painel no preview (mobile).
