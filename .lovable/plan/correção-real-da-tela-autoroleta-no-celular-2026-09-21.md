# Correção real da tela AutoRoleta no celular

## O que será corrigido

- Exibir **Banca** e **Resultado da sessão** logo abaixo do cabeçalho na aba Operar, sempre visíveis no celular, sem depender da lateral desktop.
- Manter essas informações atualizadas com os mesmos valores atuais, sem alterar cálculos ou regras.
- Reorganizar o placar de Operação ao vivo para os quatro números caberem integralmente em telas estreitas, inclusive valores monetários longos.
- Corrigir os cards do relatório para que lucro, prejuízo, saldo, nome da estratégia, mesa e aposta nunca sejam cortados.
- No celular, colocar o valor da operação abaixo da descrição, ocupando a largura disponível; no desktop, manter o valor à direita.
- Remover limites internos que dificultem a leitura do feed e deixar a página rolar verticalmente de forma natural.

## Mesa no celular

- Manter a mesa em seu tamanho legível, sem tentar comprimir todos os números na largura do telefone.
- Garantir rolagem horizontal por toque somente dentro da mesa, preservando a rolagem vertical da página.
- Adicionar indicação visual clara de que a mesa pode ser arrastada para os lados.
- Manter o restante da página sem vazamento horizontal.

## Arquivos de apresentação

- `src/pages/RoletaAutomato.tsx`: resumo móvel de banca/resultado e organização da aba Operar.
- `src/components/roleta/AutomatoOperationsFeed.tsx`: placar e cards sem cortes.
- `src/components/roleta/RouletteBettingTable.tsx`: rolagem horizontal móvel explícita e utilizável.

Nenhuma regra de aposta, gale, ciclo, estratégia, cálculo, banco, função ou hook será alterada.

## Validação

- Conferir em 375×626 e 390×844.
- Validar banca e resultado visíveis sem procurar na lateral.
- Testar valores positivos e negativos longos no placar e nos cards.
- Abrir detalhes do relatório e confirmar que nenhum texto ou valor fica escondido.
- Arrastar a mesa até a última coluna e voltar ao início usando toque simulado.
- Confirmar rolagem vertical da página antes, durante e depois da mesa.
- Validar as três abas, compilação e testes existentes.
