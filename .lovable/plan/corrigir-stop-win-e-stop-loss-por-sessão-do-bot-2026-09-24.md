# Corrigir Stop Win e Stop Loss por sessão do Bot

## Regra aprovada

- Stop Win e Stop Loss serão **globais por modo**: um conjunto para Demo e outro para Real.
- Ao ligar o Bot, o sistema registra o saldo daquele momento como **saldo inicial da sessão**.
- Exemplo Stop Loss: saldo inicial R$ 1.000 e limite R$ 500 → limite de saldo R$ 500; o Bot para quando o saldo ficar abaixo desse valor.
- Exemplo Stop Win: saldo inicial R$ 1.000 e meta R$ 300 → meta de saldo R$ 1.300; o Bot para ao atingir ou ultrapassar esse valor.
- Ao desligar e ligar novamente, começa uma nova sessão e um novo saldo inicial é registrado.
- Atingir um limite desliga o **Bot inteiro do modo**, impedindo novos sinais em todas as estratégias. Não será mais uma pausa isolada da estratégia.

## Implementação

1. **Persistir a sessão do Bot**
   - Acrescentar ao estado persistente do Bot, por usuário e modo, o saldo inicial, início da sessão, motivo/horário da parada e saldo observado na parada.
   - Ao ativar Demo, capturar a banca virtual atual.
   - Ao ativar Real, capturar somente um saldo Real disponível e válido; se não houver saldo confiável, impedir a ativação e orientar a atualizar/conectar o robô.
   - Manter sessões e limites de Demo e Real totalmente separados.

2. **Centralizar a avaliação dos limites**
   - Criar uma função única do banco para calcular os alvos usando a gestão global do modo:
     - piso Stop Loss = saldo inicial − Stop Loss;
     - alvo Stop Win = saldo inicial + Stop Win.
   - Avaliar o saldo consolidado após cada entrada liquidada, independentemente da estratégia que executou.
   - No Demo, usar a banca virtual após a liquidação.
   - No Real, usar o saldo confirmado pelo robô quando disponível e a continuidade financeira auditável da sessão, sem inventar saldo ausente.
   - Remover das rotinas Demo e Real a decisão antiga baseada em `session_profit` individual da estratégia.

3. **Parar com segurança**
   - Quando um limite for atingido, desligar o Bot do modo e desativar todas as estratégias desse modo.
   - Registrar claramente `Stop Win` ou `Stop Loss`, saldo inicial, saldo final e limite.
   - Não cancelar nem alterar financeiramente uma aposta já aceita: primeiro liquidar a entrada confirmada, depois impedir qualquer nova tentativa/operação.
   - Limpar apenas progressões futuras conforme a regra já usada ao desligar o Bot; não reescrever operações nem histórico financeiro.

4. **Ajustar Gestão e estados visíveis**
   - Exibir os campos de Stop Win/Loss somente na gestão global; estratégias individuais continuarão com ficha, tentativas, ciclos e proteção próprios, mas obedecerão aos limites globais do Bot.
   - Mostrar saldo inicial da sessão, piso do Stop Loss e alvo do Stop Win em `/autoroleta` e `/autoroleta-ia`.
   - Fazer o estado “Pausado por limite” derivar do motivo persistido real, com ação consciente para iniciar uma nova sessão.
   - Atualizar textos e resumos para explicar que os limites pertencem à sessão atual do Bot, não ao resultado de uma estratégia.

5. **Compatibilidade e validação**
   - Migração aditiva, sem apagar dados; Bots já desligados permanecem desligados e não recebem saldo inicial retroativo.
   - Cobrir com testes: ativação a R$ 1.000; Stop Loss em R$ 499,99 e não em R$ 500; Stop Win em R$ 1.300; resultados distribuídos entre estratégias; limites desativados em zero; nova base após religar; separação Demo/Real; entrada Real já aceita liquidada antes da parada.
   - Executar typecheck, testes completos, build, inspeção de banco e validação visual desktop/mobile nas duas rotas.

## Estado atual confirmado

- `process_iautobet_demo_result` e `process_iautobet_real_result` comparam hoje `session_profit` da estratégia com os limites e alteram apenas `iautobet_strategies.active`.
- `iautobet_bot_settings` guarda apenas ligado/desligado e horários; ainda não guarda o saldo-base da ativação nem o motivo da parada.
- O Demo possui banca única em `iautobet_demo_wallets`; o Real possui saldo informado pelo robô/conta e registros financeiros por sinal.
