# Painel de resultados ao vivo recolhido por padrão

## O que muda para o usuário

Na tela `/roleta`, o painel que mostra os **últimos resultados reais da mesa** passa a vir totalmente recolhido por padrão. O usuário só vê um botão/acordeão compacto (por exemplo, "Resultados ao vivo ▼"); ao clicar, o painel se expande e exibe o histórico de números, o tempo do último resultado e as ações de expandir/ocultar.

Quando recolhido, o painel não ocupa espaço visual com a lista de números, mas continua disponível com um clique. O estado expandido é temporário (não precisa ser persistido).

## Detalhes técnicos

Arquivo alterado: `src/components/roleta/RoletaLiveResults.tsx`.

- O estado inicial passa a ser `isOpen = false` (painel minimizado).
- No modo minimizado, exibe apenas um botão/acordeão com o título "Resultados ao vivo" e ícone de expandir.
- Ao clicar, expande para o layout atual (cabeçalho com pulso verde, tempo decorrido, bolinhas dos números, botões "Expandir até 200" / "Ocultar histórico").
- Preserva todas as funcionalidades existentes: cores vermelho/preto/verde, destaque dos acertos, anel âmbar no número mais recente, scroll para até 200 resultados.
- Nenhuma mudança em hooks, Edge Functions, banco de dados ou outras páginas.
