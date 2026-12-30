# Sinal entra na fila e aguarda a mesa abrir as apostas

Hoje a regra escrita diz que, se a rodada já estiver girando ou faltar tempo, o robô marca "sinal perdido" e não aposta. Isso muda: o sinal nunca se perde — ele fica na fila e entra na próxima abertura de apostas da mesa.

## Nova regra

1. Sinal gerado com a mesa aberta e com tempo suficiente: o robô entra na hora.
2. Sinal gerado com a roda girando, apostas fechadas ou sem tempo útil: o sinal fica "na fila" e o robô entra assim que a mesa abrir as apostas da próxima rodada.
3. A fila guarda um sinal por mesa. Se um novo sinal chegar para a mesma mesa antes de o anterior entrar, o novo substitui o antigo (sempre vale o mais recente).
4. O sinal só é descartado em dois casos: o usuário parar a automação (stop win/loss, botão de pânico, janela de operação encerrada) ou passar o tempo máximo de espera na fila (padrão: 10 minutos, para casos de mesa travada ou queda de conexão).
5. Os gales e o ciclo seguem a mesma lógica: se não der tempo na rodada seguinte, esperam a próxima abertura em vez de serem cancelados.

## O que muda na prática

- O campo de prazo do sinal deixa de significar "depois disso o sinal morre" e passa a significar "prazo limite de espera na fila".
- O robô informa o estado "na fila" para o app, então o usuário e o admin veem que a entrada está agendada, não perdida.
- O estado "perdida" fica reservado só para expiração da fila ou parada pelo usuário, com o motivo registrado.

## Detalhes técnicos

- `supabase/functions/iautobet-ack/index.ts`: incluir o status `enfileirada` na lista permitida (`recebida | enfileirada | enviada | recusada | perdida | liquidada | erro`) e aceitar o motivo em `error` quando `perdida`.
- `supabase/functions/iautobet-last-signal/index.ts`: a janela (`WINDOW_MS`) passa de "validade do sinal" para "tempo máximo de fila" — 10 minutos — e o campo devolvido passa a ser `queue_until` além de `expired`, indicando que o robô ainda deve executar enquanto não expirar.
- `src/lib/iautobetSignalBus.ts`: o payload publicado ganha `queue_until` (mesmo valor de `valid_until`, mantido por compatibilidade) e `queue_policy: "next_open_round"`.
- `src/hooks/useRoletaHistory.ts`: nenhuma mudança de comportamento do jogo; apenas os campos extras no payload publicado.
- `docs/iautobet-realtime.md`: reescrever a regra da seção 3 (Escutar os sinais) e a lista de limites para a política de fila, com a tabela de estados atualizada.
- Documento para o dev: gerar uma versão v2 do guia em Word com a nova regra de fila destacada.

Nada muda para quem não usa o robô; nenhuma página ou módulo do IA Roleta é alterado.
