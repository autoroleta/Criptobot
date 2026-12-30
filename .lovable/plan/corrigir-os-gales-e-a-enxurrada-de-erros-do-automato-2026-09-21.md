# Corrigir os gales e a enxurrada de erros do Automato

## Diagnóstico confirmado

Na última sequência, o mesmo sinal gerou **11 registros de gale 1, 18 de gale 2 e 12 de gale 3**. O acionamento da tela e vários acionamentos simultâneos do servidor passaram pela verificação de duplicidade antes que o primeiro registro fosse salvo.

Além disso:
- tentativas com `ws_TimeoutError` foram consideradas como gale já executado, então não houve nova tentativa válida;
- o vigia avançou para gale 2 e gale 3 pela quantidade de resultados transcorridos, sem exigir que o gale anterior tivesse sido realmente aceito;
- uma resposta `bets_not_open` ficou registrada de forma contraditória como aposta aceita e depois como Red, embora a aposta não tivesse entrado.

## Correção

1. **Deixar o servidor como único responsável pelos gales**
   - Remover o disparo concorrente feito pela tela da Roleta.
   - A tela continuará somente acompanhando e exibindo o andamento em tempo real.

2. **Criar uma trava única por sinal e etapa**
   - Impedir no banco qualquer repetição de `entrada`, `gale1`, `gale2` ou `gale3` para o mesmo sinal, mesmo com várias chamadas simultâneas.
   - Reservar a etapa antes de chamar a casa, fechando a brecha entre “verificar” e “gravar”.

3. **Executar os gales estritamente em sequência**
   - Gale 1 somente após a entrada aceita perder.
   - Gale 2 somente após o gale 1 aceito perder.
   - Gale 3 somente após o gale 2 aceito perder.
   - Nunca pular etapas porque mais resultados chegaram durante uma falha ou atraso.

4. **Distinguir aposta efetuada de tentativa recusada**
   - `bets_not_open`, timeout, sinal cancelado ou qualquer recusa não serão contabilizados como aposta, Red ou gale concluído.
   - Se a rodada fechar antes da confirmação, o sistema aguardará a próxima abertura dentro do prazo seguro, sem multiplicar chamadas.
   - Somente confirmação inequívoca da casa poderá marcar a etapa como aceita.

5. **Tornar o vigia idempotente e resiliente**
   - Processar no máximo uma etapa pendente por sinal em cada rodada.
   - Repetir de forma controlada apenas falhas recuperáveis, com limite e intervalo, sem gerar uma enxurrada no relatório.
   - Encerrar imediatamente ao detectar Green ou limite de gales.

6. **Corrigir relatório, histórico e auditoria**
   - Mostrar uma linha principal por etapa, atualizando seu estado: aguardando, confirmada, recusada, Green ou Red.
   - Preservar detalhes técnicos para o admin, sem poluir o relatório do cliente com dezenas de mensagens iguais.
   - Corrigir a última sequência afetada para não contar apostas recusadas como perdas reais, preservando qualquer aposta comprovadamente aceita.

## Validação

- Simular entrada + 3 gales com chamadas concorrentes e confirmar uma única execução por etapa.
- Simular `bets_not_open`, timeout e cancelamento, garantindo que nenhum deles vire Red nem avance indevidamente.
- Confirmar que um Green em qualquer etapa encerra a sequência imediatamente.
- Conferir ficha e multiplicador em cada gale, saldo antes/depois, histórico e relatório ao vivo.
- Fazer uma validação final com ficha mínima na conta autorizada, sem publicar o aplicativo.

## Limites do trabalho

A correção ficará isolada no Automato e no registro de suas apostas. Roleta, BacBo, Aviator, Mines, pagamentos, licenças e demais páginas não serão alterados.
