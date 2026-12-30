# Histórico de aulas da conta suporte

## Resultado
Criar um histórico de demonstração dos últimos 7 dias exclusivamente para `suporte@autoroleta.com.br`, com dados completos para vídeos de treinamento.

- Demo: banca de R$ 1.000,00 até R$ 8.637,75.
- Real demonstrativo: banca de R$ 1.500,00 até R$ 10.900,00.
- Uma sessão por dia e por modo, com operações distribuídas ao longo do dia.
- Em cada modo: 3 sessões encerradas por Stop Loss e 4 por Stop Win.
- Mesas, estratégias, alvos, tentativas, gales, resultados, saldos e marcadores coerentes entre gráfico e relatórios.

## Identificação e segurança
- Mostrar no cabeçalho dessa conta: **Dados de demonstração**.
- Manter os registros restritos à conta de aulas e marcados internamente como sintéticos para auditoria.
- Não chamar a 1win, não criar filas de envio, não simular confirmação externa e não disparar apostas.
- Não alterar dados das demais contas.

## Implementação
- Inserir sessões e operações históricas nas fontes já usadas pelos gráficos e relatórios.
- Usar as estratégias automáticas já geradas para a conta, com rotação entre as três mesas disponíveis.
- Registrar eventos terminais de Stop Win/Stop Loss para os marcadores verde/amarelo.
- Ajustar as bancas exibidas ao saldo final solicitado e manter o sistema desligado após a carga.
- Acrescentar o aviso no cabeçalho do painel completo e compacto somente para a conta de aulas.

## Validação
- Conferir contagem, soma de lucros/prejuízos e sequência de saldos em Demo e Real.
- Confirmar 7 sessões por modo, 3 Stop Loss e 4 Stop Win em cada modo.
- Abrir gráfico, operações, relatórios e estratégias nos dois modos em desktop e celular.
- Confirmar que nenhuma fila, trava ou execução financeira Real foi criada.
