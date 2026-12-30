# Novo modo: IA NEURAL (cruzamento de regiões atrasadas)

## Ideia
Um novo tipo de análise que olha os últimos 100 resultados reais da mesa e escolhe apenas os números que estão na interseção das regiões mais "atrasadas" (que saíram bem menos que as concorrentes).

## Como a escolha funciona
Para cada grupo de comparação, calcula a frequência nos últimos 100 resultados (o zero fica de fora da contagem dessas famílias):

1. Cor: Vermelho x Preto
2. Paridade: Par x Ímpar
3. Metade: Baixo (1-18) x Alto (19-36)
4. Dúzias: 1ª x 2ª x 3ª
5. Colunas: 1ª x 2ª x 3ª

Regra de seleção por família:
- Só entra no cruzamento a família em que existe uma diferença relevante (a opção mais fraca precisa estar pelo menos ~15% abaixo da média das outras da mesma família). Se a família estiver equilibrada, ela é ignorada — não filtra nada.
- Nas famílias de 3 opções (dúzias e colunas), escolhe a única claramente mais atrasada.

Resultado final: os números que pertencem a TODAS as famílias escolhidas.

Exemplo (Roulette Green): Par + Alto + 2ª Dúzia + 3ª Coluna -> apenas os números que atendem aos quatro filtros ao mesmo tempo.

## Quantidade de números
O sinal mostra o cruzamento puro — a quantidade de fichas escolhida pelo usuário é ignorada nesse modo (o seletor de fichas fica oculto/desabilitado quando IA Neural está selecionado).

Salvaguardas:
- Se o cruzamento ficar vazio, o sistema relaxa o filtro removendo a família com menor diferença, até sobrar pelo menos 1 número.
- Se sobrar apenas 1 número, o sinal é apresentado normalmente com esse número.

## O que o usuário vê
- Novo cartão de tipo de aposta: "IA NEURAL" ao lado dos 4 atuais (Meia mesa, Dúzia/coluna seca, Dúzia/coluna dupla, Números exatos + vizinhos).
- No sinal, além dos números, um resumo curto das regiões detectadas, por exemplo: "Par · Alto · 2ª Dúzia · 3ª Coluna".
- Chance de acerto continua sendo calculada pela cobertura (mesma fórmula atual), então cruzamentos pequenos mostram porcentagem menor.

## Detalhes técnicos
- `src/lib/roletaAnalysis.ts`: nova função `buildNeuralSignal(history)` com a contagem por família, teste de desvio (limiar 15%), interseção e relaxamento progressivo; usa os últimos 100 resultados do histórico já carregado.
- `src/hooks/useRoletaGame.ts`: adiciona `'ia_neural'` ao tipo `BetArea`, roteia para `buildNeuralSignal`, e ignora `chipCount` nesse modo.
- `src/components/roleta/RoletaWheel.tsx`: novo cartão de seleção e ocultação do seletor de fichas quando `ia_neural` estiver ativo.
- `supabase/functions/roleta-signal/index.ts`: aceita `betArea: 'ia_neural'` no fallback (sem histórico, cai no comportamento atual de vizinhos).
- Novo campo `regions: string[]` no sinal para exibir o resumo das regiões; gravação em `roleta_signal_history` continua usando `bet_label`/`numbers` como hoje.
- Não altera páginas de oferta, admin, licenças nem o catalogador.
