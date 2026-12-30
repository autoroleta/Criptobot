# Encerramento “LOSS COMPLETO” no relatório do Automato

## Objetivo
Quando a entrada e todos os gales configurados terminarem em Red, adicionar uma linha final no relatório com a mensagem **“LOSS COMPLETO”** e a soma de todo o valor perdido na sequência.

## Implementação
- Ajustar o fechamento das apostas para detectar o Red do último gale configurado.
- Somar os valores efetivamente aceitos da entrada e dos gales dessa sequência.
- Salvar uma única linha final na auditoria do cliente, evitando duplicação quando o fechamento rodar novamente.
- Destacar esse encerramento como perda no relatório ao vivo e no painel administrativo.
- Manter as mensagens individuais de Red de cada etapa para auditoria detalhada.

## Validação
- Confirmar que uma sequência encerrada antes por Green não recebe “LOSS COMPLETO”.
- Confirmar que o total considera apenas apostas aceitas.
- Confirmar que o encerramento aparece uma única vez e atualiza em tempo real.
- Não publicar o aplicativo.
