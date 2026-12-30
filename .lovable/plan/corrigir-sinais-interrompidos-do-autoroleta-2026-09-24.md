# Corrigir sinais interrompidos do AutoRoleta

## Diagnóstico confirmado

Os registros mostram dois fenômenos diferentes sendo apresentados como sinais interrompidos:

1. **Bloqueio normal por operação única**
   - O AutoRoleta permite somente uma operação por usuário e modo.
   - Na última hora, o Demo registrou 64 confirmações concorrentes, cada uma gravada duas vezes como `sinal_ignorado` por caminhos sobrepostos do banco.
   - Esses sinais não começaram uma operação; foram descartados porque outra entrada ou tentativa já estava aguardando resultado.

2. **Operação Real fantasma bloqueando todas as mesas**
   - Existe uma operação Real presa desde `24/09/2026 01:37 UTC`, na `Vip_Auto_Roulette`, fase `entrada`.
   - O Bot Real está desligado, a estratégia não está pronta e não existe sinal correspondente na fila persistente.
   - Mesmo assim, estratégias automáticas Real continuam ativas e o detector Real cria a operação antes de confirmar que o Bot pode receber o sinal.
   - A criação do payload então retorna sem enfileirar nada, mas o estado `pending_stage/operation_id` permanece aberto.
   - Desde essa trava, foram observados **1.385 sinais Real ignorados** por “outra operação em andamento”. A chave ativa também nunca registrou comunicação do robô (`last_seen_at` vazio).

3. **Cancelamentos Demo legítimos, mas com texto genérico**
   - Nas últimas 24 horas houve 12 cancelamentos Demo: 8 por mesa sem novo resultado em 3 minutos e 4 porque a estratégia foi desativada durante uma operação.
   - O gatilho de pausa cancela imediatamente a operação pendente. Isso também é acionado por mudanças de modo ou desligamento que desativam estratégias.

## Correção proposta

1. Impedir o detector Real de confirmar padrões quando o Bot Real estiver desligado, o acesso não estiver liberado, a estratégia não estiver pronta ou o robô não tiver comunicação válida.
2. Tornar a abertura Real atômica: só manter `pending_stage` e `operation_id` se o sinal tiver sido efetivamente criado na fila; caso contrário, desfazer a reserva no mesmo processamento.
3. Criar recuperação segura para estados Real sem fila correspondente, encerrando-os como cancelados sem resultado e sem impacto financeiro.
4. Evitar que geradores criem ou reativem estratégias Real enquanto o Bot Real estiver desligado; o gerador pode continuar criando modelos, mas eles ficam prontos/pausados até o Bot ser ligado.
5. Remover a gravação duplicada de `sinal_ignorado` no Demo, mantendo um único evento por padrão bloqueado.
6. Diferenciar na interface e no histórico:
   - “Sinal aguardando outra operação” para concorrência normal;
   - “Operação cancelada: mesa sem resposta” para timeout;
   - “Operação interrompida: estratégia ou modo pausado” para pausa explícita;
   - “Robô não conectado” no Real sem comunicação.
7. Adicionar testes para Bot Real desligado, payload não criado, operação fantasma, concorrência Demo/Real, troca de modo e cancelamento sem alteração de saldo.
8. Validar com consultas somente leitura, testes, compilação e inspeção das duas telas, sem acionar o robô ou a casa.

## Preservação

Não alterar pagamentos, stake, proteção zero, gales, ciclos, liquidação, histórico financeiro ou isolamento Demo/Real. A limpeza atingirá somente estados sem aposta confirmada e sem registro financeiro.
