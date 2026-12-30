# Corrigir encerramento das operações demo

## Objetivo
Restaurar o encerramento das perdas definitivas sem alterar apostas, pagamentos, progressões, carteira ou histórico existente.

## Implementação
- Criar a função ausente que resolve a configuração efetiva de gerenciamento: configuração global quando escolhida e configuração própria da estratégia nos demais casos.
- Manter as permissões restritas ao processamento interno.
- Adicionar verificações de regressão para os dois escopos e executar os testes existentes de apostas para todos os resultados de 0 a 36.
- Confirmar no banco que uma perda final não é revertida por erro e que não permanecem operações demo presas.

## Segurança dos dados
- Não reescrever nem recalcular o histórico de 23/09.
- Manter o modo demo desligado durante a correção e só reativá-lo após os testes passarem.
- Não alterar payouts 36x/3x/2x, gales, ciclos, stop win/loss, proteção no zero ou saldo atual.
