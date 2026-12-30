# Corrigir estratégias que não iniciam operações

## Problema confirmado
- A estratégia **vermelho** foi salva como pronta, mas permaneceu inativa porque já existia outra estratégia rodando.
- Uma estratégia automática antiga foi pausada enquanto tinha uma entrada pendente; esse estado ficou preso e pode bloquear novas entradas.

## Alterações
1. Ao pausar uma estratégia, limpar com segurança qualquer entrada pendente que ainda não virou aposta.
2. Antes de reservar uma nova entrada, remover travas pendentes pertencentes a estratégias já inativas.
3. Ajustar o botão principal: se houver estratégias prontas ainda paradas, ele inicia essas estratégias; só mostra **Parar todas** quando todas as marcadas já estiverem rodando.
4. Manter a regra de apenas uma operação real por vez, sem cancelar entradas já em andamento de estratégias ativas.

## Validação
- Ativar a estratégia simples em todas as roletas mesmo com outra estratégia já rodando.
- Confirmar que um padrão reconhecido gera a entrada na rodada seguinte.
- Confirmar que pausar uma estratégia não deixa o AutoRoleta bloqueado.
