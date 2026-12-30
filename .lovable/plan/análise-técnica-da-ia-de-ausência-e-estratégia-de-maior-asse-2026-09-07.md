# Análise técnica da IA de Ausência e estratégia de maior assertividade

## O que eu testei (dados reais)

O sistema está recebendo dados de **23 mesas ativas** (não 5): Speed Roulette 1 e 2, Speed Auto, American, Auto Roulette, Roulette Espanol, Vip, Azure, Roleta Brasileira, French, Ruby, Lucky 6, Mega Brasileira, Auto Mega, Macao, Power Up, Green, Mega, Mega 3000, Vip Auto, Fortune, Immersive Deluxe e Immersive (mais 2 mesas Prive quase paradas).

Baixei os últimos 2.000 resultados de cada mesa (mais de 44 mil rodadas) e simulei a IA de Ausência rodada a rodada — em cada ponto do histórico ela escolhe os 10 números mais atrasados e eu confiro se saiu nas 3 rodadas seguintes.

## Resultado do teste (mais de 40.000 simulações)

| Configuração | Acerto na 1ª | Acerto até a 3ª | Puro acaso |
|---|---|---|---|
| 10 frios, janela 100 | 26,98% | 60,80% | 61,14% |
| 10 frios, janela 200 (atual) | 26,92% | 60,56% | 61,14% |
| 10 frios, janela 300 | 26,86% | 60,69% | 61,14% |
| 10 frios, janela 500 | 26,72% | 60,50% | 61,14% |
| 10 **quentes** (oposto) | 26,97% | 60,83% | 61,14% |

Conclusão objetiva: **a escolha por ausência não muda a taxa de acerto**. Olhar 100, 200 ou 500 resultados dá o mesmo número, e escolher os mais quentes dá exatamente o mesmo. O mesmo vale para o cruzamento por dúzia/coluna atrasada (32,6% real contra 32,4% do acaso).

Ou seja: **a assertividade não vem do critério de escolha, vem de quantos números o sinal cobre e de quantas tentativas o usuário faz.**

## O que realmente controla a assertividade

| Sinal | Cobertura | 1 tentativa | Até 2 | Até 3 | Até 4 |
|---|---|---|---|---|---|
| 10 números | 10 | 27% | 47% | 61% | 71% |
| 1 dúzia/coluna | 12 | 32,6% | 54,4% | 69,2% | 79,2% |
| 18 números / cor / par-ímpar / alto-baixo | 18 | 48,7% | 73,5% | 86,4% | 92,9% |
| **2 dúzias ou 2 colunas** | 24 | 64,8% | 87,5% | **95,4%** | 98,3% |

Valores medidos nos dados reais das 23 mesas, praticamente idênticos à probabilidade teórica.

## Orientação recomendada

1. **Não vender a IA de Ausência como sinal seco de 10 números com 1 tentativa** — ela fecha em ~27% e gera reclamação.
2. **Melhor combinação assertividade x apelo comercial:** 2 dúzias ou 2 colunas com até 3 tentativas → **95% de acerto real**, confirmado em 40 mil rodadas. É a configuração que mais reduz reembolso.
3. **Meio-termo premium:** 18 números (ou cor / par-ímpar / alto-baixo) com 3 tentativas → **86%**.
4. **IA de Ausência (10 números):** manter como modo "alto retorno", mas com a regra explícita de **3 tentativas** (61%) e, se quiser subir, ampliar de 10 para 14 números (76% em 3 tentativas).

## O que eu proponho implementar

1. **Nova IA de Ausência: 10 números + 1 vizinho (pedido atual).** Além dos 10 números que menos saíram nos últimos 200 resultados, o sinal passa a incluir 1 vizinho de cada lado na roda física (roda europeia, com o zero na sequência). Cobertura média sobe de 10 para ~23 números. No backtest: **62,3% na 1ª tentativa, 85,4% até a 2ª e 94,1% até a 3ª** (contra 27% / 46% / 61% do modo antigo). Mantidos o critério de atraso, a deduplicação e a contagem de Green/Red em 3 tentativas.
2. Deixar as 3 tentativas explícitas na tela do modo Ausência (1ª, 2ª, 3ª), já que a assertividade depende delas.
3. Criar um selo/indicador de assertividade estimada por modo, calculado a partir da cobertura real do sinal (fórmula validada acima), no lugar do número aleatório 73%–99,1% de hoje.
4. Marcar o modo de 2 dúzias/colunas como o "modo segurança" recomendado dentro da tela, com destaque visual (95% em 3 tentativas, maior acerto comprovado).

Alterações restritas ao módulo da Roleta (`src/lib/roletaAnalysis.ts`, `useRoletaGame.ts`, `RoletaWheel.tsx`, `RoletaTelemetry.tsx` e a função `roleta-signal`). Nenhuma outra tela é tocada.

## Detalhes técnicos

- Backtest walk-forward por mesa, janela deslizante, sem vazamento de dado futuro; zero excluído das famílias, mantido como perda.
- Testadas janelas de 100/200/300/500 e cortes de 8 a 18 números, além do inverso (quentes) como grupo de controle.
- Todos os desvios ficaram dentro de ±0,6 ponto percentual do acaso, dentro do erro amostral para n≈40.000 — não há sinal estatístico de "atraso" explorável.
