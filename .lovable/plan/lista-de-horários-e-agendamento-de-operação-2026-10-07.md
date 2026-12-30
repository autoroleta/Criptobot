# Lista de Horários e Agendamento de Operação

Duas opções novas, desligadas por padrão. Quem não usar não percebe nenhuma mudança. Convivem com a Aposta Direta e com todas as regras atuais.

## Regras comuns

- Horários interpretados no fuso de Brasília (America/Sao_Paulo); exibidos assim na tela.
- Tolerância de 7 segundos: um relógio do servidor (cron a cada segundo via laço curto dentro de uma execução por minuto) dispara o que estiver entre o horário exato e +7s. Fora da janela, o item é registrado como "perdido" (não dispara atrasado).
- Prioridade absoluta mantida: Stop Win/Stop Loss globais, saldo insuficiente e desligamento manual vencem qualquer agendamento.
- Erros de execução não desligam o Real. Em Real, nenhum resultado é inventado: a entrada segue o fluxo atual de liquidação confirmada pela 1win.
- Idempotência: cada disparo é reservado uma vez por (item, data de execução); repetir o relógio nunca cria segunda entrada.

## Funcionalidade 1 — Lista de Horários (por estratégia)

- No editor da estratégia: bloco "Entradas por horário" com lista de `HH:MM:SS` e chave "Repetir todo dia" por item; adicionar/remover.
- No disparo: cria um sinal "cego" para a estratégia (mesmas apostas, ficha, mesas da estratégia), entrando para a próxima rodada com apostas abertas, pelo mesmo caminho de sinais já existente (claim, lock da conta, checagens Real). A partir daí gale, ciclo, stop, Aposta Direta funcionam como hoje.
- Estratégia desligada ou robô desligado no modo: não dispara (registrado como "ignorado — estratégia inativa").
- Conflitos:
  - Operação em andamento na estratégia: cancela e mostra no feed "Entrada por horário 14:30:00 cancelada — operação em andamento".
  - Aposta Direta em sequência ativa: ignora sem aparecer no feed; grava só no registro interno.
  - Dois horários coincidentes: o segundo é ignorado enquanto o primeiro estiver em execução (registrado no feed).
- Uso único: após disparar (ou ser cancelado) fica "executado"; repetição diária volta no dia seguinte.
- Auditoria por entrada: `schedule_id`, horário agendado, horário real, repetia/único, motivo se cancelado. Selo "Entrada por horário 14:30:00" no feed, histórico e auditoria admin.

## Funcionalidade 2 — Agendamento de Operação

- Nova seção "Agendamentos" (na Gestão, por modo Demo/Real): criar item com escopo (Global ou uma estratégia), ação (Ligar/Desligar), data e hora `DD/MM/AAAA HH:MM:SS`. Uso único; lista com estado (pendente, executado, cancelado) e opção de excluir pendentes.
- Global = liga/desliga o robô do modo (todas as estratégias ativas); individual = liga/desliga a estratégia.
- Ligar o Real por agendamento passa pelas mesmas checagens de liberação do servidor que o botão (conexão 1win, saldo, consentimento já dado). Se falhar, registra o motivo no feed e não liga.
- Validação na criação (servidor, também usada pela tela):
  - Sequência inválida no mesmo alvo (dois "Ligar" sem "Desligar" entre eles, ou dois "Desligar").
  - Global e individual com ações opostas no mesmo instante (dentro de 7s).
  - Quando há conflito, a tela mostra um aviso explicando e pede a escolha: "Manter os dois e o global prevalece", "Manter os dois e o individual prevalece", ou "Cancelar criação". A escolha e o horário dela ficam gravados no próprio agendamento.
- Execução: se o alvo já estava no estado pedido, executa mesmo assim e registra "executado — já estava ativo/inativo".
- Auditoria: escopo, ação, horário agendado, horário real, estado anterior, preferência de conflito e seu horário. Exibido no feed, histórico e auditoria admin.

## Arquivos

Banco (migração aditiva, requer sua aprovação):
- Nova tabela `iautobet_strategy_time_entries` (estratégia, usuário, horário, repetir, ativo, última data executada).
- Nova tabela `iautobet_operation_schedules` (usuário, modo, escopo, estratégia opcional, ação, data/hora, estado, preferência de conflito, horário da escolha, estado anterior, horário real).
- Nova tabela `iautobet_schedule_runs` (registro idempotente de cada disparo e motivo, incluindo o registro interno da Aposta Direta).
- RLS: leitura e escrita só do próprio usuário nas configurações; execuções escritas só pelo servidor. Admin lê tudo.
- Funções: `save_iautobet_time_entries`, `save_iautobet_operation_schedule` (com detecção de conflito), `delete_iautobet_operation_schedule`, `run_iautobet_due_schedules` (dispara entradas por horário criando o sinal pelo enfileiramento existente e executa ligar/desligar reaproveitando as funções atuais de ativação), cron chamando o relógio.
- Leituras de feed/auditoria (`get_iautobet_user_operation_activity`, `get_iautobet_user_activity`, auditoria admin) passam a incluir os novos eventos.

Funções de servidor:
- Novo `supabase/functions/iautobet-scheduler/index.ts` — relógio protegido por cron, laço de 1s por ~55s chamando `run_iautobet_due_schedules`, e despacho Real pelo caminho atual.
- `supabase/functions/_shared/nativeDispatch.ts` — aceitar sinais de origem "horário" com a mesma marcação/claim.
- `supabase/functions/execute-1win-bet/index.ts` — gravar a origem "horário" nos eventos (sem mudar regras de envio).

Interface:
- Novo `src/hooks/useOperationSchedules.ts` e `src/hooks/useStrategyTimeEntries.ts`.
- Novo `src/components/roleta/StrategyTimeEntries.tsx` (bloco no editor) e uso em `src/components/roleta/AutoRoletaStrategies.tsx`.
- Novo `src/components/roleta/OperationSchedules.tsx` (lista, criação, aviso de conflito) e uso em `src/components/roleta/AutoRoletaManagement.tsx`.
- `src/lib/operationSchedules.ts` — regras puras: janela de 7s, detecção de conflitos, formatação de datas.
- `src/lib/automatoOperations.ts`, `src/components/roleta/AutomatoOperationsFeed.tsx`, `src/components/admin/AutoRoletaWagerAudit.tsx`, `src/components/admin/RoletaAutoStrategyAudit.tsx` — selos e eventos novos.
- `src/pages/RoletaAutomato.tsx` e `src/pages/AutoRoletaCompact.tsx` — ligar os novos blocos.
- `supabase/functions/_shared/operaiKnowledge.ts` — explicar as duas opções no suporte/tutorial.
- `AGENTS.md` — regra de arquitetura do relógio único no servidor.

Testes:
- Novo `src/test/operationSchedules.test.ts`: janela de 7s, item único vs diário, conflitos (dois ligar, global x individual), prevalência gravada.
- Teste transacional no banco (com rollback): disparo cria um único sinal, cancela com operação em andamento, ignora com Aposta Direta ativa, ligar/desligar com estado anterior.

Validação: typecheck, testes, build e verificação visual. Sem publicação do app.
