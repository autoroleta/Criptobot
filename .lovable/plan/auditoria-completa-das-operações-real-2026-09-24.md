# Auditoria completa das operações Real

## Objetivo
Garantir que cada cartão de operação Real possa ser comprovado do início ao fim: padrão confirmado, entrada enviada, aceite ou recusa do motor, número da rodada, liquidação, lucro/prejuízo e saldo da conta.

## Diagnóstico confirmado
- A tela atual monta as operações a partir de `iautobet_strategy_activity` e complementa sinais ausentes com `iautobet_signal_queue`.
- Os eventos são agrupados por `operation_id` no navegador e atualizados a cada 5 segundos.
- A fila registra `ack_status`, identificador da rodada, resultado recebido e vínculo com `roleta_resultados`.
- A liquidação financeira fica em `iautobet_strategy_executions`, também ligada por `operation_id` e `result_id`.
- Há divergência real nos dados de hoje: uma operação teve resultado líquido de **R$ 1,00** na liquidação, mas os eventos da tela somam **R$ 5,00**, pois o Green foi gravado duas vezes com lucro.
- `balance_before`, `balance_after` e `robot_balance_before` estão vazios nas operações verificadas. Portanto, hoje os cartões não comprovam a alteração do saldo na casa.
- Também existem operações recentes recusadas com fila `failed`; elas precisam aparecer como não realizadas, sem impacto financeiro.

## Implementação

### 1. Criar uma visão canônica de auditoria por operação
- Consolidar, no banco, estratégia, fila, confirmações do motor, resultados da mesa e liquidação.
- Usar `iautobet_strategy_executions` como fonte financeira oficial, evitando somar eventos narrativos duplicados.
- Relacionar cada tentativa pelos campos `operation_id`, `stage`, `result_id`, identificador da rodada e sinal.
- Classificar claramente: aguardando envio, enviada, confirmada, recusada, ganha, perdida, empatada, incompleta ou inconsistente.

### 2. Corrigir os valores mostrados em Operações
- Fazer os cartões e placares consumirem a fonte canônica.
- Exibir lucro líquido uma única vez por tentativa e por operação.
- Não considerar recusas, cancelamentos sem aposta ou eventos duplicados como movimentação financeira.
- Preservar toda a trilha narrativa para consulta, sem usá-la como soma contábil.

### 3. Auditar a confirmação da aposta
- Mostrar para cada tentativa: valor solicitado, aceite do motor, horário, mesa integrada, rodada e resposta final.
- Diferenciar “entrada enviada” de “entrada confirmada”.
- Quando faltar confirmação, encerrar visualmente como “Não realizada” com o motivo técnico traduzido.

### 4. Cruzar com o resultado real da mesa
- Conferir o `result_id` da fila contra `roleta_resultados`.
- Validar número, mesa, rodada e horário usados na liquidação.
- Sinalizar duplicidade, resultado ausente, mesa divergente ou liquidação sem resultado correspondente.

### 5. Tornar o saldo auditável
- Registrar saldo antes e depois quando o motor devolver esses valores.
- Quando a resposta não trouxer saldo, consultar o saldo real após a conclusão e marcar a origem e o horário da leitura.
- Nunca inventar saldo: mostrar “não confirmado pela casa” quando não houver comprovação.
- Separar claramente lucro calculado da operação e variação efetivamente observada na conta.

### 6. Relatório administrativo e relatório do cliente
- No relatório recolhido de Operações, exibir a linha do tempo completa de cada `operation_id`.
- No Terminal Real do administrador, destacar inconsistências entre fila, resultado, liquidação e saldo.
- Manter os registros permanentes por cliente para auditoria e defesa de contestação, sem expor senha, chave ou token.

### 7. Validação
- Auditar todas as operações Real de hoje e produzir contagens de: realizadas, recusadas, concluídas, pendentes e inconsistentes.
- Conferir manualmente amostras com entrada simples, gale, Green, Loss e falha do motor.
- Testar atualização em tempo real, fechamento dos cartões, totais do placar e saldo.
- Executar testes automatizados, verificação de tipos, compilação e validação visual autenticada.
- Não enviar apostas reais durante os testes.

## Resultado esperado
Cada operação exibida terá uma trilha verificável e um único resultado financeiro oficial. Divergências ou ausência de saldo serão mostradas explicitamente, em vez de serem apresentadas como valores confirmados.
