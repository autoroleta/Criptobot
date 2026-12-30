# Reduzir a espera e esclarecer a confirmação das apostas Real

## Diagnóstico confirmado agora
- Na aposta da Mega Roulette criada às 23:09:17, a 1win aceitou a ordem às 23:09:24 com `queued: true`, mas sem identificador de rodada. O resultado `betResult` chegou às 23:10:43 e foi registrado às 23:10:45 como Win. A leitura e o registro após o resultado levaram aproximadamente 2 segundos; a espera principal foi de 79 segundos entre aceite e resultado da 1win.
- O feed dessa mesa registrou resultados às 23:09:17, 23:10:01 e 23:10:45 (cerca de 44 segundos por giro). A aposta enviada depois do primeiro resultado só recebeu confirmação financeira no giro das 23:10:45; os números do feed não provam a rodada em que a 1win colocou a aposta.
- Outra operação dessa conta levou mais de 13 minutos para aparecer como concluída por falha de conciliação depois que o resultado já tinha chegado. Portanto, a duração exibida nem sempre significa demora da mesa ou do recebimento do resultado.

## Resultado esperado
- Mostrar separadamente quando a aposta foi aceita e ficou na fila, quando chegou o resultado da 1win e quando terminou o registro financeiro. Evitar sugerir que o sistema ainda está “interpretando” uma aposta já aceita.
- Registrar Win/Loss imediatamente após o `betResult` válido, sem aguardar uma rodada extra. Se o resultado chegar mas a gravação falhar, mostrar “Resultado recebido; registro pendente”, não “aguardando a casa”.
- Se a 1win não enviar um resultado correlacionável após os giros esperados, exibir aviso claro e iniciar conferência segura; nunca decidir pelo número do feed, saldo ou tempo decorrido, nem reenviar a aposta.

## Implementação
1. Medir, por aposta e mesa, os marcos sinal → envio → aceite/fila → chegada do `betResult` → saldo confirmado → gravação final, incluindo fechamentos da conexão e falhas de conciliação; comparar com a sequência do feed apenas para diagnóstico, não para liquidar.
2. Conferir a documentação e os eventos reais da integração para descobrir o significado de `queued: true` sem `roundId` e se existe confirmação de inclusão na rodada ou consulta oficial de resultado por ID. Usar esses dados somente com vínculo inequívoco ao ID da aposta e à mesa.
3. Corrigir atrasos internos demonstrados pelas medições, especialmente gravação/recuperação após resultado conhecido, preservando o processamento único, a trava da conta, o resultado da 1win e a não repetição de ordens. Não encurtar arbitrariamente a espera enquanto a aposta aceita ainda puder receber resultado.
4. Ajustar os estados no painel e relatório para distinguir “na fila da 1win”, “aguardando resultado”, “resultado recebido; registro pendente” e “sem confirmação”; mostrar horários e duração da etapa atual em um só local.
5. Testar offline fila por duas rodadas, resultado imediato e tardio, `betResult` sem correspondência, interrupção da conexão, resultado recebido com falha de gravação, recuperação idempotente e aposta rejeitada. Conferir horários de operações novas iniciadas pelo usuário, sem ligar o robô nem fazer aposta de teste.

## Limites técnicos e de segurança
Manter a conexão até o `betResult` da mesma aposta. O feed público de resultados não substitui a confirmação individual da 1win; saldo não demonstra Win/Loss. Caso a 1win não ofereça identificação de rodada nem consulta por aposta, informar essa limitação e não prometer finalização em 30–40 segundos.
