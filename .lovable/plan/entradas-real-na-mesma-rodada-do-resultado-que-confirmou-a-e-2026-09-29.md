# Entradas Real na mesma rodada do resultado que confirmou a estratégia

## Objetivo
Toda entrada Real (inicial e gales) deve ser aceita pela 1win na rodada imediatamente seguinte ao resultado que confirmou o sinal, sem pular giro, em todas as estratégias e roletas. Nunca reenviar aposta aceita nem inventar resultado.

## Etapa 1 — Medição com dados reais (sem apostar)
Para as últimas operações Real de todas as mesas, montar uma linha do tempo por entrada:
- horário do giro na mesa (gameId/time do provedor) → chegada na VPS → chegada no OperAI → sinal criado → despacho iniciado → conexão aberta → `operate` com `onTable` → aposta enviada → aceite (`queued`, `roundId`) → `betResult`.
- Comparar com a janela de apostas de cada mesa (ex.: Mega Roulette ~18 s após o resultado).
- Identificar em qual trecho os segundos são perdidos e se a 1win marca `queued: true` sempre que a aposta chega depois do fechamento.

## Etapa 2 — Correções no caminho crítico (conforme a medição)
1. **Entrada na mesa antes do sinal**: manter a mesa ativa (pré-conexão) durante toda a sessão Real ligada para as mesas das estratégias ativas, não apenas quando falta um resultado; aposta continua exigindo sinal confirmado.
2. **Sinal gerado junto com o resultado**: criar e despachar o sinal na mesma transação/chamada da gravação do resultado, sem aguardar outras rotinas (recuperação, saldo de outras contas, catálogo).
3. **Aposta enviada pela conexão já aberta**: o sinal é entregue ao processo que já está com `onTable: true`, eliminando conexão + `operate` (~5–7 s) do caminho da aposta.
4. **Saldo**: usar o saldo confirmado mais recente da sessão aberta sem nova ida e volta bloqueante, mantendo a checagem de saldo suficiente antes da ordem.
5. **Gales**: preparar o próximo gale no momento em que o `betResult` de Loss chega, na mesma conexão, para entrar no giro seguinte.
6. **Feed**: reduzir a latência VPS → OperAI (envio imediato por giro, sem lotes) e registrar o horário do provedor para auditoria.

## Etapa 3 — Painel e auditoria
- Mostrar no acompanhamento: "entrou na rodada seguinte" ou "entrou na fila (rodada posterior)", com os segundos gastos em cada trecho.
- Registrar no relatório admin o atraso entre resultado de confirmação e aceite.

## Validação
- Testes offline: sinal com mesa já ativa, mesa desconectada, dois sinais da mesma conta, gale imediato, saldo insuficiente, desligamento durante a sessão ativa.
- Validar ao vivo apenas em operações iniciadas pelo usuário; sucesso = aceite sem `queued` e resultado no giro seguinte ao da confirmação. Sem aposta de teste automática.

## Limites preservados
Trava por conta, reivindicação única do sinal, HMAC, espera pelo `betResult` na mesma conexão, Stop Win/Loss, Demo inalterado. Se a 1win exigir um tempo mínimo que torne impossível entrar na rodada seguinte, isso será mostrado com os números medidos, sem prometer o impossível.
