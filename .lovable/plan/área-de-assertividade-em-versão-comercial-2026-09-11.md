# Área de assertividade em versão comercial

Redesenhar as duas telas de assertividade para ficarem bonitas em print de divulgação, e permitir clicar num resultado para abrir um detalhamento completo, com simulação de lucro por valor de aposta ajustável.

## 1. "Meu desempenho" (tela do cliente)

Novo topo comercial:
- Painel de destaque com a assertividade em número grande, anel de progresso neon e selo "Resultados reais registrados pelo sistema".
- Linha de contadores: Greens, Reds, Sequência atual, Melhor sequência.
- Bloco "Simulação de ganhos": seletor de valor por jogada (R$ 10 · R$ 25 · R$ 50 · R$ 100 e campo livre) mostrando lucro estimado no período, com aviso curto de que é exemplo ilustrativo.
- Gráfico de evolução mantido, com visual mais forte (linha neon, ponto final destacado, marca d'água discreta "iaroleta.com").
- Filtros Hoje / 7 dias / 30 dias / Tudo mantidos.

Lista de jogadas:
- Cada item vira um cartão clicável, com número sorteado, tentativa e horário.
- Ao clicar, abre um detalhe da jogada: mesa, tipo de análise, números indicados, rodadas que saíram, resultado, tentativa e o quanto aquela jogada teria rendido com o valor escolhido.

## 2. Assertividade no painel admin

- Cabeçalho com os mesmos cartões de destaque (assertividade, greens, reds, abandonos) em estilo comercial.
- Mesmo seletor de valor de aposta, aplicado ao total geral do período.
- Gráficos existentes mantidos, com paleta e tipografia alinhadas à tela do cliente.
- Clique numa barra de tipo de análise abre um detalhe daquele tipo: quantidade de jogadas, greens, reds, assertividade e lucro simulado.

## Como o lucro é calculado

Cálculo local no navegador, sem tocar em pagamentos nem em dados novos. Por jogada:
- custo = valor escolhido por rodada, multiplicado pelo número de tentativas usadas até o desfecho (green na 1ª, 2ª ou 3ª tentativa; red conta 3);
- retorno no green pelo pagamento padrão da roleta conforme o tipo de aposta registrado (número seco/vizinhos 36x sobre a ficha certeira, dúzia/coluna 3x, meia mesa 2x);
- lucro = retorno − custo, somado no período filtrado.

Quando o tipo de aposta não estiver registrado na jogada, ela entra apenas nas contagens e fica de fora da simulação, para o número não ficar inflado.

## Detalhes técnicos

- Arquivos alterados: `src/components/roleta/RoletaHistoryPanel.tsx`, `src/components/admin/RoletaAssertividade.tsx`, além de um novo `src/lib/roletaProfitSim.ts` com a fórmula compartilhada e um novo componente de modal de detalhe da jogada.
- `useRoletaHistory` passa a expor também `betArea`/`chipCount` da jogada (campos já existentes em `roleta_signal_history`) para alimentar a simulação; nenhuma migration é necessária.
- Textos novos adicionados ao dicionário `src/i18n/roleta/game.ts` nos quatro idiomas já suportados.
- Sem alterações em pagamentos, licenças, Cakto, Stripe, geo-routing ou páginas comerciais. Sem publicação em produção neste turno.
