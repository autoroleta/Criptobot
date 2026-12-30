# Auditoria das últimas 72 operações do AutoRoleta

## Objetivo
Gerar um relatório verificável das 72 operações demo mais recentes de hoje, no horário de São Paulo, para decidir com segurança se o AutoRoleta pode ser colocado em produção.

## Evidência já confirmada
- As 72 operações mais recentes estão encerradas: 57 ganharam, 15 perderam e nenhuma ficou sem evento terminal.
- Elas contêm 145 entradas, todas com valor positivo, `operation_id`, saldo anterior e saldo posterior.
- O resultado agregado da amostra é **R$ 494,00**.
- Não existem operações demo atualmente presas em andamento.
- Há um bloqueio: **4 das 72 operações** registraram 11 erros de configuração para as chaves `choice:1a_duzia` e `choice:3a_duzia`. Portanto, a recomendação atual não será “pronto para produção” até essa incompatibilidade ser corrigida e retestada.

## Entrega do relatório
- Criar uma planilha com uma linha por operação e uma área detalhada com todas as entradas/tentativas.
- Em cada operação mostrar:
  - número sequencial e identificador;
  - estratégia;
  - roleta;
  - horário da primeira entrada e do encerramento em `America/Sao_Paulo`;
  - valor de cada entrada, incluindo proteção no zero quando aplicável;
  - nível da entrada: inicial, Gale 1, Gale 2 etc.;
  - número sorteado em cada tentativa;
  - resultado de cada tentativa e resultado final da operação;
  - total apostado, lucro/prejuízo e saldo após o encerramento;
  - duração e quantidade de tentativas;
  - nível de auditoria e motivo.
- Incluir uma aba/resumo com operações, acertos, perdas, taxa de acerto, resultado financeiro e incidências por roleta e estratégia.

## Critério de auditoria
- **Aprovada**: operação encerrada, valores e saldos presentes, resultado coerente com o lucro líquido e nenhum erro registrado.
- **Atenção**: operação encerrada, mas com cancelamento ou recuperação automática que não alterou indevidamente a banca.
- **Crítica**: erro de configuração/processamento, ausência de terminal, valor/saldo ausente, identificador inconsistente ou resultado incompatível com o lucro líquido.

## Verificação de prontidão
- Conferir a sequência cronológica completa de cada operação: confirmação, entradas, resultados intermediários e encerramento.
- Validar que somente uma operação ficou ativa por vez.
- Conferir matematicamente a continuidade dos saldos entre as 145 entradas.
- Separar cancelamentos legítimos de falhas e confirmar que não entraram no placar.
- Identificar todas as operações afetadas pelas chaves de dúzia incompatíveis.
- Emitir conclusão objetiva: **Aprovado**, **Aprovado com ressalvas** ou **Reprovado para produção**, acompanhada dos bloqueios encontrados.

## Limite desta etapa
Esta etapa audita e documenta os dados existentes. Não altera pagamentos, gales, ciclos, carteira, liquidação nem o histórico; qualquer correção encontrada será apresentada separadamente antes de ser aplicada.
