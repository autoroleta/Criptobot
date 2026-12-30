# Acelerar o envio das apostas Real

## Objetivo
Após a estratégia confirmar um sinal, iniciar o envio à 1win o mais rápido possível, sem esperar a apuração de apostas anteriores de outras contas. A confirmação da casa continua obrigatória antes de registrar resultado ou saldo. Não prometer tempo fixo quando a rede ou a 1win demorarem.

## Diagnóstico verificado
- A Demo registra a entrada no próprio processamento do resultado; o Real prepara um sinal e chama a integração externa depois da gravação do resultado.
- A ingestão Real faz consultas e recuperação de apostas pendentes **antes** de procurar novos sinais; então percorre até 100 sinais em sequência e espera cada chamada à função de apostas terminar, inclusive a espera pelo resultado da 1win de até cinco minutos.
- Nos 16 sinais Real enviados nas últimas 24 horas, o intervalo entre criação do sinal e marcação de envio foi **3,70 s em média**, **3,45 s na mediana**, **5,12 s no percentil 95**. Em uma operação recente, a conexão foi aberta após a marcação de envio, mas o comando de aposta saiu cerca de três segundos depois, após a confirmação da mesa. Esses tempos são fases distintas.
- Os logs recentes mostram repetidas falhas de recuperação de uma pendência antiga; ela deve ser diagnosticada separadamente e não atrasar novas entradas nem ser reapostada.

## Implementação proposta
1. Instrumentar os marcos do caminho Real: resultado recebido, sinal gravado, despacho iniciado, saldo confirmado, conexão aberta, mesa confirmada, aposta enviada e aceite. Medir percentis por fase sem registrar segredos, e identificar gargalos por conta/mesa.
2. Mover consulta de saldos pendentes e recuperação para uma rotina independente do caminho crítico de novas entradas. Manter reconciliação durável e alarmes para erros; diagnosticar a pendência que está falhando repetidamente, sem inventar liquidação.
3. Despachar cada sinal novo assim que sua gravação for confirmada, sem aguardar o resultado de outros sinais. Usar entrega interna autenticada e fila durável para retomada; limitar concorrência por conta e permitir contas diferentes em paralelo. Confirmar primeiro que o ambiente suporta a execução desacoplada durante toda a espera pelo resultado; se não suportar, usar um trabalhador durável separado em vez de depender de uma chamada que termina com a ingestão.
4. Reduzir apenas consultas redundantes e trabalho sequencial antes do comando de aposta. Preservar saldo fresco da 1win antes de cada aposta, validação de mesa/onTable, `operate(false) → operate(true)`, trava por conta, reivindicação única do sinal, conferência de robô ligado, espera pelo `betResult` na mesma conexão e bloqueio de resultados incertos. Nenhum atalho pode antecipar a aposta à confirmação da mesa.
5. Testar com sinais e respostas simuladas: contas distintas em paralelo, dois sinais da mesma conta, duplicidade, saldo insuficiente, desligamento, mesa lenta, falha da rede, reinício do trabalhador e resultado tardio; comprovar que nenhuma aposta é repetida. Publicar gradualmente e comparar latências antes/depois em sinais reais iniciados pelos usuários, sem realizar aposta de teste automaticamente.

## Resultado esperado
O atraso causado pelo processamento sequencial deixa de reter sinais de outras contas. A velocidade final ainda depende da confirmação do saldo e da mesa pela 1win; as métricas mostrarão exatamente onde qualquer demora restante acontece.

## Detalhes técnicos
Preservar a fila `iautobet_signal_queue` como fonte de verdade, autenticação interna HMAC por sinal, `gateway_request_id` como reivindicação irreversível e índice único de trava da conta. Não usar navegador, evento Realtime público, chamadas sem confirmação de entrega nem reenvio de sinal já reivindicado para criar apostas. Manter Demo isolada.
