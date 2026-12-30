# Ciclo do Automato: continuar a sequência após um LOSS COMPLETO

## O problema

Hoje o ciclo não existe na prática. Os campos "Ciclos" e "Multiplicador do ciclo" são salvos, mas nada no sistema os usa: cada novo sinal sempre começa com o valor da ficha configurado, mesmo depois de perder a sequência inteira de gales. Confirmado no código: só as etapas de gale têm multiplicador aplicado, e nenhuma parte do fechamento das jogadas marca que um ciclo começou.

## Como o ciclo vai funcionar

1. Um sinal perde a entrada e todos os gales configurados (LOSS COMPLETO).
2. O sistema pega o valor da ficha da última aposta dessa sequência e multiplica pelo multiplicador do ciclo.
3. O próximo sinal entra já com esse valor na primeira entrada, e os gales daquele sinal são calculados a partir dele.
4. Se der Green em qualquer etapa, o ciclo zera e o próximo sinal volta ao valor da ficha configurado.
5. Se perder de novo a sequência completa, sobe para o ciclo seguinte (nova multiplicação), até o número de ciclos configurado. Ao esgotar os ciclos, tudo volta ao valor original.
6. Com a proteção no zero ativa e sinal que cobre o zero, vale o multiplicador de ciclo do zero.
7. Desligar a aposta automática ou usar a parada de emergência zera o ciclo.

Exemplo com ficha R$ 1,00, 2 gales de 1,5x e ciclo 2x:
entrada R$ 1,00 → gale 1 R$ 1,50 → gale 2 R$ 2,25 (tudo perdido) → próximo sinal entra com R$ 4,50, gale 1 R$ 6,80, gale 2 R$ 10,20.

## Relatório

Cada troca de ciclo aparece no relatório ao vivo e na auditoria: "Ciclo 1 de 2 iniciado — próxima entrada com ficha R$ 4,50" e "Ciclo zerado após o Green". Na tela do Automato, um selo mostra o ciclo atual e o valor da próxima entrada.

## Detalhes técnicos

- Migração em `iautobet_configs`: colunas `cycle_level` (int, 0), `cycle_base_stake` (numeric, nulo) e `cycle_updated_at`.
- `settle_iautobet_after_resultado()`: no ramo que grava `loss_completo`, calcular a nova base (ficha da última execução aceita da sequência × multiplicador de ciclo, respeitando a proteção no zero), incrementar `cycle_level` até `cycle_count` e registrar a atividade `ciclo`. Ao gravar um Green, zerar `cycle_level`/`cycle_base_stake` e registrar a atividade de reset.
- `_shared/iautobetPlaceCore.ts`: base da ficha passa a ser `cfg.cycle_base_stake ?? cfg.stake`; `stageFactor` continua igual (gales multiplicam sobre a base). Arredondamento `roundChip` mantido.
- `iautobet-config` (save) e `iautobet-panic`: zerar `cycle_level`/`cycle_base_stake` quando a aposta automática é desligada ou o valor da ficha é alterado.
- Frontend isolado ao Automato: `useAutomato.ts` expõe `cycle_level`/`cycle_base_stake` (somente leitura); `RoletaAutomato.tsx` mostra o selo; `AutomatoRelatorio.tsx` ganha o tipo `ciclo`.
- Nada fora do módulo Automato é alterado. Não publicar.
