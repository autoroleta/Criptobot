# Reconsultar e reiniciar operações Real com segurança

## Objetivo
Permitir que o próprio usuário resolva uma operação Real retida, sem precisar pedir correção manual e sem risco de repetir uma aposta já aceita.

## Diagnóstico confirmado
A operação exibida recebeu da 1win um **Win**, número 18, retorno líquido de R$ 10 e saldo confirmado de R$ 138,23. Ela ficou retida porque a resposta informou `stake: 1` para uma entrada de R$ 5 distribuída em várias fichas; a regra de recuperação comparou a ficha unitária com o total e recusou a conciliação.

## Implementação
- Corrigir a recuperação para validar entradas de múltiplas fichas pelo total exato das posições enviadas, mantendo resultado, saldo e identificador da 1win como fonte da verdade.
- Adicionar ao serviço da conta a ação **Reconsultar operação**:
  - tenta novamente a liquidação quando já existe resultado completo e correlacionado;
  - se ainda não existe resultado, mantém a aposta protegida e informa claramente que não pode reiniciar com segurança;
  - nunca envia nem repete aposta durante a reconsulta.
- Adicionar no aviso da conta o botão **Reconsultar operação** e atualizar automaticamente saldo, trava e estado da tela.
- Após uma conciliação confirmada, limpar a trava e permitir **Reiniciar operações**, usando as estratégias e o gerenciamento atuais em uma nova sessão.
- Aplicar a recuperação à operação atual da conta afetada, sem alterar resultados nem enviar aposta.

## Validação
- Testar Win multi-ficha, resposta repetida e resultado ainda ausente.
- Confirmar que a ação não chama o envio de apostas.
- Confirmar que a operação atual vai para o relatório como Win e que a trava deixa de aparecer.
- Manter o modo Real no estado escolhido pelo usuário; nenhuma aposta será iniciada durante a validação.
