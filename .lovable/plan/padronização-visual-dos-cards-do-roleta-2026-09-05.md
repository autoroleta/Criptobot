# Padronização visual dos cards do /roleta

Refazer apenas o visual das três seções de seleção em `src/components/roleta/RoletaWheel.tsx`, mantendo 100% da lógica: cliques, bloqueio VIP (`isAreaLocked`/`isChipLocked`), `onLockedClick`, abertura de cassino em popup, `data-tutorial` e roteamento. Nenhuma outra página é tocada.

## Regra de cores (3 cores no máximo)

- **Borda neutra padrão:** `border-white/10` + fundo `bg-white/[0.03]`, hover `border-white/25` — todos os cards, sempre.
- **Seleção (única cor de destaque):** verde — `border-green-500/60 bg-green-500/10 text-green-300` — apenas no card selecionado, igual em todas as seções.
- **Bloqueado/VIP:** fundo escurecido `bg-white/[0.02] border-white/5` com opacidade reduzida no texto + cadeado pequeno no canto + mini badge "VIP" em verde (mesma cor do botão Cadastrar). Um único estilo de bloqueio para as duas seções.

Eliminar: bordas vermelhas em cards bloqueados/selecionados, amarelo isolado no chip selecionado, dourado nos cadeados.

## 1. Grid "Escolha sua Roleta"

- Remover o campo `emoji` de `CASINOS` e os emojis do título da seção; substituir por um ícone vetorial Lucide único e consistente em cada card (`CircleDot` para roleta, mesmo `strokeWidth` e tamanho em todos).
- Todos os cards: mesma borda neutra, mesmo raio (`rounded-lg`), padding e altura uniformes (altura mínima fixa para alinhar a grade 2 colunas).
- Texto em até 2 linhas: nome principal (`text-xs font-bold`, `leading-tight`) + subtítulo pequeno em cor secundária quando houver (ex: "Cashback no Zero" vira subtítulo; "Roleta em Dobro | Cashback no Zero" vira nome "Roleta em Dobro" + subtítulo).
- `ExternalLink` fixo no canto superior direito, `opacity-40`, `group-hover:opacity-80`.
- Selecionado: padrão verde único. Sem cores por "tipo" de roleta.

## 2. Seção "Escolha no que gerar o sinal"

- Card selecionado: mesmo verde do grid de roletas (hoje "Dúzia coluna dupla" usa vermelho isolado — remover).
- Cards bloqueados: estilo único de bloqueio (fundo escurecido, borda neutra fraca, texto dessaturado, cadeado pequeno no canto, badge "VIP" verde pequeno). Hoje usam `border-roleta-red/15` e cadeado dourado — substituir.
- Manter "Somente no plano VIP" como descrição do bloqueado.

## 3. Seção "Com quantas fichas quer jogar?"

- Grade uniforme `grid-cols-3` com cards de altura idêntica (`min-h` fixo), mesmo padding/raio/borda neutra — corrige o desalinhamento/corte.
- Selecionado: verde único (hoje é `border-amber-400` amarelo — remover).
- Bloqueados: mesmo padrão de bloqueio da seção 2 (cadeado pequeno + opacidade reduzida), sem criar terceiro estilo.
- Número continua em destaque tipográfico (`Orbitron`), descrição pequena em cor secundária.

## Fora de escopo (não alterar)

- Lógica de sinais, mesa de números, resultado, cooldown, CTA "JOGAR AGORA".
- Cores da mesa de roleta (vermelho/preto dos números) e do resultado gerado — são funcionais.
- Outras páginas, rotas, modais de compra e header.

## Verificação

- `rg` para confirmar remoção das classes vermelhas/âmbar dos cards; typecheck + build.
- Playwright desktop e mobile: screenshot das três seções em estado grátis (com bloqueados VIP) confirmando padrão único de borda, seleção verde e bloqueio consistente.
