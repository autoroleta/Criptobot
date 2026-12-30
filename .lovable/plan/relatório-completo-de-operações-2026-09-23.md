# Relatório completo de operações

## O que será feito
- Transformar o bloco “Operações hoje” em um acesso para abrir o relatório completo.
- Adicionar filtro por dia e intervalo de horário, mantendo também os filtros de resultado e estratégia.
- Mostrar todas as operações que correspondem aos filtros, sem deixar as anteriores recolhidas.
- Recalcular no próprio relatório os totais de operações, acertos, taxa de acerto e resultado do período escolhido.
- Manter o histórico resumido atual na tela principal.

## Comportamento
- O relatório abrirá inicialmente no dia atual, das 00:00 às 23:59.
- O usuário poderá escolher outra data e ajustar hora inicial e final.
- Um botão “Limpar filtros” permitirá consultar todas as operações carregadas.
- Cada item exibirá horário, roleta, estratégia, aposta, resultado, valor e detalhes da operação.
- No modo Demo, o relatório solicitará uma quantidade ampla de operações para não ficar limitado às 80 atuais; no modo Real, usará todos os registros disponíveis no relatório em tempo real.

## Detalhes técnicos
- Criar uma janela responsiva de relatório reutilizando os cards e vocabulário atuais.
- Separar o filtro do resumo da tela principal para não alterar o placar diário existente.
- Filtrar pelas datas locais do usuário e validar intervalos de horário inválidos.
- Validar a apresentação e os controles no computador e no celular.
