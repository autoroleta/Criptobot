# Restaurar o acesso vitalício do Laerte e proteger estornos

## Diagnóstico confirmado
- A compra mensal do Laerte foi estornada em 14/09/2026.
- A compra vitalícia dele continua paga e está vinculada à mesma licença e à conta usada no login.
- O tratamento atual de estorno vence toda licença ativa encontrada pelo telefone. Como mensal e vitalício reutilizaram o mesmo registro, o estorno antigo marcou a licença vitalícia como vencida.

## Correção imediata
1. Restaurar a licença vinculada ao Laerte para `vitalicio` e `active`, sem vencimento, preservando o vínculo com a conta atual.
2. Confirmar que o login passa a reconhecer a licença e deixa de mostrar “teste acabou”.

## Correção definitiva
1. Ajustar somente o webhook da Cakto para que um estorno encerre acesso apenas quando não existir outra compra paga válida para o mesmo cliente.
2. Antes de vencer uma licença, consultar os demais pedidos pagos do telefone:
   - se existir vitalício pago, manter/restaurar `vitalicio`, `active` e sem vencimento;
   - se existir anual ou mensal ainda válido, manter o melhor plano válido;
   - somente vencer a licença quando nenhum direito pago válido permanecer.
3. Vincular a decisão ao pedido estornado e ao histórico de compras, evitando que um estorno de plano antigo derrube uma migração posterior.

## Validação
- Conferir no banco que o Laerte ficou com vitalício ativo e a compra vitalícia permanece paga.
- Testar os cenários: mensal estornado sem outra compra, mensal estornado após vitalício, anual estornado após vitalício e estorno do próprio vitalício sem outra compra.
- Confirmar compilação e logs da função.

## Escopo
- Sem alterações em Roleta, Aviator, Mines, BacBo, tela financeira ou outros pagamentos.
- Sem publicação do site; apenas a correção dos dados do Laerte e da função responsável pelo evento da Cakto.
