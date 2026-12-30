# Corrigir operações demo presas e cancelamentos ausentes

## Implementação
- Expirar somente estados de estratégias demo ativas, preservando e registrando o `operation_id` correto antes de limpar o estado.
- Usar o horário de recebimento da reserva para impedir expiração antecipada causada pelo horário informado pelo catalogador.
- Ao pausar ou desativar uma estratégia com operação aberta, registrar `cancelada` antes de limpar o estado.
- Remover a limpeza silenciosa de estados inativos dentro da trava global; qualquer encerramento terá evento terminal.
- Encerrar manualmente a operação `0664b2ac` com `cancelada`, sem alterar banca ou placar.

## Validação
- Confirmar no banco que múltiplas estratégias na Mega Roulette não impedem a liquidação da operação ativa.
- Executar testes transacionais com rollback para próximo giro liquidando e mesa offline por mais de cinco minutos cancelando com o mesmo `operation_id`.
- Confirmar que o card deixa de ficar “Em andamento” após receber `cancelada`.
- Conferir giros, execuções, número sorteado e saldo ao vivo, sem mudar pagamentos, gales, ciclos ou carteira.

## Detalhes técnicos
- As correções serão feitas nas funções e gatilhos do banco; o agrupador do relatório já encerra cards ao receber `cancelada`.
- A operação presa será corrigida por ajuste pontual de dados, separado da migração estrutural.
