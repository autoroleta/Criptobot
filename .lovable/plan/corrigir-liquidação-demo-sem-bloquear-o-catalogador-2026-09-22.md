# Corrigir liquidação demo sem bloquear o catalogador

## Implementação
- Separar a atribuição de `operation_id` por tabela, eliminando qualquer acesso a campos inexistentes.
- Auditar os demais gatilhos envolvidos no resultado, execução, atividade, carteira e trava global.
- Isolar falhas por estratégia no processamento demo: registrar o erro e preservar o giro recebido.
- Adicionar idempotência usando a identidade externa disponível do giro, sem remover histórico.

## Validação
- Executar cenários transacionais de entrada, perda com gale, ganho e perda final.
- Confirmar que uma falha simulada no robô não desfaz o giro do catalogador.
- Conferir no banco execuções com resultado, número sorteado e saldo, uma única operação aberta e ausência de duplicatas novas.
- Acompanhar American Roulette e VIP Auto Roulette ao vivo para confirmar continuidade dos giros.

## Detalhes técnicos
- Mudanças estruturais e funções serão aplicadas por migração.
- Pagamentos, gales, ciclos e carteira permanecerão inalterados.
- A proteção contra erro será limitada ao processamento de cada estratégia, mantendo os demais usuários e mesas em funcionamento.
