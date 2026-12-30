# IA Neural — cruzamento completo de todas as famílias

## Objetivo
Hoje a IA Neural calcula o atraso de todas as famílias (cor, paridade, metade, dúzia, coluna), mas na hora de escolher o sinal final olha **somente** dúzias e colunas — as regiões atrasadas de cor/paridade/metade são calculadas e descartadas. O pedido é cruzar de verdade todos os dados.

## Como vai funcionar

1. Manter a análise atual: últimos 100 resultados, zero ignorado, desvio mínimo de 15% para cada região de cada família.
2. Nova etapa de cruzamento: para cada uma das 6 regiões (3 dúzias + 3 colunas), calcular um **score de confluência**:
   - Quantas das regiões atrasadas de cor / paridade / metade contêm aquela dúzia ou coluna (contagem de números em comum).
   - Peso extra quando a própria dúzia/coluna também está atrasada acima do limiar.
   - Desempate pelo atraso bruto (menor contagem nos últimos 100).
3. O sinal final continua sendo **uma dúzia completa ou coluna completa** (regra anterior mantida), mas agora a escolhida é a que tem o maior cruzamento com todas as famílias atrasadas — não apenas a mais atrasada isolada.
4. Fallback: se nenhuma família passar do limiar, escolhe a dúzia/coluna mais atrasada (comportamento atual).
5. Internamente expor o detalhamento do cruzamento (quais regiões entraram na conta) para uso futuro no painel, sem exibir explicações do modo na interface (continua oculto e restrito aos 2 usuários liberados).

## Arquivos
- `src/lib/roletaAnalysis.ts` — reescrever `buildNeuralSignal` com o score de confluência entre todas as famílias; manter `analyzeNeuralRegions` como base.

## Verificação
- Rodar o cálculo contra dados reais das mesas ativas e confirmar que o sinal muda quando cor/paridade/metade atrasadas apontam para outra região.
- Typecheck + build.
