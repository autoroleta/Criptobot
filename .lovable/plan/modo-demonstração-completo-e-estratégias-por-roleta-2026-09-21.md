# Modo demonstração completo e estratégias por roleta

## Objetivo
Transformar cada estratégia salva em uma automação independente, capaz de acompanhar uma ou várias roletas em tempo real. O modo **Demonstração** seguirá exatamente as mesmas regras do modo **Real** — leitura do padrão, entrada, Green/Red, gales, LOSS COMPLETO, ciclos, limites e relatório — mas sem enviar dinheiro à casa de aposta.

## Experiência do usuário
- Adicionar no topo da AutoRoleta um seletor grande e sempre visível: **DEMONSTRAÇÃO | REAL**.
- No modo Demonstração:
  - pedir uma **banca virtual inicial personalizada**;
  - dispensar conexão com a casa de aposta;
  - mostrar saldo virtual, lucro/prejuízo, valor em risco e estado da operação;
  - permitir reiniciar a banca com confirmação.
- No modo Real:
  - manter conexão, saldo e envio para a casa como já funciona;
  - deixar claro que as apostas usam saldo real.
- Na criação da estratégia, adicionar **Rodar nas roletas** com seleção múltipla das mesas Pragmatic ativas.
- Exibir as roletas escolhidas no resumo e nos cartões de **Minhas estratégias**.
- Permitir várias estratégias ativas simultaneamente, cada uma com suas mesas, padrão, entrada, gestão e resultado próprios.

## Motor das estratégias
- Mover as estratégias do armazenamento do navegador para o cadastro do usuário no banco, mantendo importação automática das estratégias já salvas no dispositivo.
- Para cada novo resultado recebido de uma mesa:
  1. localizar somente as estratégias ativas vinculadas àquela mesa e ao modo atual;
  2. atualizar a leitura individual de repetição, ausência ou sequência exata;
  3. quando o padrão confirmar, criar uma entrada para a rodada seguinte;
  4. liquidar a entrada exclusivamente pelo primeiro resultado posterior à confirmação;
  5. marcar **Green** quando o número estiver dentro da aposta e **Red** quando estiver fora;
  6. após Red, executar o próximo gale até o limite configurado;
  7. após perder entrada + todos os gales, registrar **LOSS COMPLETO** com o total perdido;
  8. se houver ciclos disponíveis, calcular a nova ficha pela última ficha perdida × multiplicador do ciclo e iniciar uma nova sequência no próximo sinal;
  9. ao obter Green, encerrar a sequência e zerar o ciclo daquela estratégia;
  10. ao esgotar os ciclos, voltar a ficha ao valor original.
- Aplicar o mesmo arredondamento de ficha para múltiplos de R$ 0,10 no Demo e no Real.
- Evitar duplicidade com reserva atômica por estratégia, mesa, rodada e etapa.
- Manter estados separados por estratégia e mesa, para duas estratégias não compartilharem gale, ciclo ou saldo por engano.

## Cálculos do modo Demonstração
- Débito: subtrair do saldo virtual o total aceito da entrada/gale.
- Crédito de Green:
  - número exato: retorno de 36× por número vencedor;
  - dúzia ou coluna: retorno de 3×;
  - vermelho/preto, par/ímpar e alto/baixo: retorno de 2×;
  - apostas combinadas somam somente os retornos correspondentes às posições realmente vencedoras.
- Lucro da etapa = retorno recebido − total apostado.
- Resultado da sequência = soma da entrada e dos gales realizados.
- LOSS COMPLETO = soma das apostas perdidas daquela sequência.
- Ciclos usam a última ficha da sequência perdida como base, respeitando quantidade e multiplicador cadastrados.
- Recusar uma entrada quando o saldo virtual não cobrir a rodada e registrar o motivo em linguagem simples.
- Aplicar máximo por rodada, proteção no zero, stop gain e stop loss igualmente nos dois modos.

## Dados e segurança
- Criar tabelas próprias para estratégias, mesas vinculadas e estado operacional por estratégia/mesa, com acesso restrito ao dono e acesso administrativo para auditoria.
- Guardar modo, banca inicial/atual, padrão, aposta, gestão, estado do gale/ciclo e datas de ativação.
- Relacionar execuções e atividades à estratégia para relatórios independentes.
- Nunca misturar banca virtual com saldo real nem exigir credenciais no modo Demonstração.
- Ao trocar o seletor global entre Demo e Real, mostrar somente operações e totais daquele modo; estratégias já ativas no outro modo serão pausadas com confirmação para impedir operação invisível.

## Relatório ao vivo
- Mostrar, por estratégia e roleta: padrão sendo acompanhado, progresso da leitura, sinal confirmado, entrada simulada/real, valor, resultado da rodada, gale atual, ciclo atual, Green, Red, LOSS COMPLETO e saldo após cada operação.
- Identificar claramente cada linha como **DEMO** ou **REAL**.
- Exibir totais separados por estratégia e um resumo do modo selecionado.

## Validação
- Testar repetição, ausência e sequência exata em mais de uma roleta.
- Testar Green de primeira, Green em cada gale, LOSS COMPLETO, avanço e esgotamento dos ciclos.
- Comparar os cálculos Demo e Real com a mesma sequência de resultados.
- Testar várias estratégias simultâneas sem cruzamento de estado.
- Confirmar que Demo nunca chama a casa de aposta e que Real mantém as travas atuais.
- Validar desktop e celular, atualização em tempo real, persistência após recarregar e ausência de duplicações.

## Detalhes técnicos
- A avaliação será executada no servidor quando os resultados chegam, sem depender da tela aberta.
- As regras serão centralizadas em um único motor usado por Demo e Real; somente o adaptador final muda: Demo movimenta a banca virtual, Real envia à casa.
- As mudanças de banco serão aplicadas em uma nova migração com permissões e proteção por usuário; migrations históricas não serão alteradas.
