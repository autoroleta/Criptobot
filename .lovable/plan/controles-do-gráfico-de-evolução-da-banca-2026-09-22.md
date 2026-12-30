# Controles do gráfico de evolução da banca

## O que será feito
- Adicionar filtros de período: Hoje, 7 dias, 30 dias e Tudo.
- Adicionar seletor de quantidade: 80, 200, 500 e todas as operações disponíveis.
- Adicionar zoom horizontal no gráfico, com botões de aproximar, afastar e restaurar.
- Permitir navegar pelo trecho ampliado sem perder o uso no celular.
- Manter Saldo inicial, Saldo atual, Máxima e Mínima calculados sobre o período visível.

## Comportamento
- O gráfico continuará abrindo com as últimas 80 operações para manter o carregamento rápido.
- Ao escolher outro período ou quantidade, o painel buscará novamente os dados e atualizará automaticamente.
- O filtro selecionado e o zoom afetarão apenas o gráfico; o placar e o histórico de operações continuarão com seu comportamento atual.
- Em “Tudo”, a consulta usará um limite seguro amplo para preservar a estabilidade.

## Detalhes técnicos
- Tornar o limite do relatório configurável no carregamento do modo demo.
- Filtrar as operações concluídas pelas datas de início/fim antes de montar a curva.
- Usar o controle nativo de janela do gráfico para zoom e navegação, com botões acessíveis para desktop e celular.
- Validar cálculo do saldo inicial do recorte, filtros, quantidades, zoom e responsividade.
