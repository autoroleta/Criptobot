# Aposta Direta (sequência contínua após o padrão)

Opção adicional de gerenciamento. Desligada por padrão; nada muda para quem não ativar.

## Regras

- Ativável na gestão global do modo (Demo/Real) ou por estratégia individual (estratégia manual com gestão própria tem prioridade sobre a global, seguindo o roteamento atual).
- Parâmetros: Quantidade de rodadas, Parar após X wins, Parar após X losses (0 = critério desligado; pelo menos um precisa ser > 0 para ativar). O primeiro critério atingido encerra a sequência.
- Fluxo: padrão confirmado → entrada 1 normal → após o resultado, contabiliza → se nenhum critério foi atingido, cria nova entrada na rodada seguinte da mesma mesa → ao atingir um critério, encerra e volta a aguardar padrão.
- Gale dentro da sequência: perdeu → próxima rodada sobe um nível de gale; win em qualquer nível = 1 win e gale volta ao nível 0; loss só conta quando todos os níveis de gale perdem (ciclo completo = 1 loss), e então o gale volta ao nível 0 (ciclos/recomeços seguem a regra atual).
- "Rodadas" conta apenas ciclos completos: um win em qualquer nível de gale ou um loss completo (todos os gales perdidos) consome 1 rodada; gales individuais não consomem rodadas. O nome de tabela com prefixo `iautobet_` segue o padrão já existente no banco do OperAI (ex.: `iautobet_strategies`, `iautobet_configs`).
- Stop Win/Stop Loss globais, saldo insuficiente, desligar o Bot ou a estratégia continuam encerrando tudo como hoje. Erros de execução não desligam o Real (regra atual); em Real, uma rodada sem resultado confirmado da 1win nunca vira loss — a sequência aguarda/encerra sem inventar resultado.
- Nenhuma rodada pulada: a próxima entrada é criada assim que o resultado anterior é liquidado, reaproveitando a conexão de mesa já aberta (mecanismo atual de passagem da conexão entre etapas, com todas as checagens reexecutadas).

## Auditoria

Cada entrada grava no detalhe/evento: `direct_sequence_id`, `direct_round` e `direct_total` (ex.: "Aposta Direta — rodada 2/5"), wins/losses acumulados e motivo do encerramento (rodadas, wins, losses, stop global, desligamento). Exibido no feed de operações, histórico e auditoria admin.

## Arquivos

Banco (migração versionada, aditiva — requer sua aprovação):
- Colunas `direct_enabled`, `direct_rounds`, `direct_stop_wins`, `direct_stop_losses` na gestão global (`iautobet_configs` e gestão Demo) e em `iautobet_strategies`.
- Nova tabela `iautobet_direct_sequences` (usuário, modo, estratégia, mesa, rodada atual, wins, losses, nível de gale, estado, motivo), com RLS de leitura do próprio usuário e escrita só pelo servidor.
- Ajuste em `process_iautobet_demo_result` e `process_iautobet_real_result`: após liquidar, avançar a sequência e criar a próxima entrada na mesma mesa sob o lock da conta; idempotente por sequência+rodada.

Funções de servidor:
- `supabase/functions/execute-1win-bet/index.ts` — aceitar a próxima entrada da sequência e reaproveitar a conexão da mesa.
- `supabase/functions/_shared/nativeDispatch.ts` — marcação de sequência no claim/lock.
- `supabase/functions/iautobet-config/index.ts` — validar e salvar os novos campos.

Interface:
- `src/hooks/useAutomato.ts`, `src/hooks/useDemoManagement.ts`, `src/hooks/useAutoStrategies.ts` — novos campos.
- `src/components/roleta/AutoRoletaManagement.tsx` — bloco "Aposta Direta" (liga/desliga + 3 campos).
- `src/components/roleta/AutoRoletaStrategies.tsx` — mesmo bloco na edição da estratégia.
- `src/lib/autoRoletaManagement.ts` — regra pura de contagem (função de progresso da sequência) usada na prévia.
- `src/lib/automatoOperations.ts`, `src/components/roleta/AutomatoOperationsFeed.tsx`, `src/components/admin/AutoRoletaWagerAudit.tsx` — selo "Aposta Direta 2/5".
- `supabase/functions/_shared/operaiKnowledge.ts` — explicar a opção no suporte/tutorial.

Testes:
- Novo `src/test/directBetSequence.test.ts`: win no gale 0/1/2, loss só após ciclo completo, reset do gale após win, cada critério de parada, combinação (o primeiro vence), critérios em zero.
- Teste transacional no banco (com rollback) confirmando nova entrada após liquidação, sem duplicar e parando no critério.

Validação: typecheck, testes, build e verificação visual da Gestão e do feed. Sem publicação do app.
