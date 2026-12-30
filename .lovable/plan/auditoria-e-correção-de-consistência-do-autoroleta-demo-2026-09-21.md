# Auditoria e correção de consistência do AutoRoleta demo

## Diagnóstico confirmado

- **Não existe hoje uma banca demo por usuário.** Cada estratégia possui `initial_balance`, `current_balance` e `session_profit`. A tela mistura o saldo da estratégia selecionada (ou o campo local de R$ 1.000,00) com a soma do resultado de todas as estratégias.
- No retrato auditado do usuário havia **32 estratégias demo, 25 aposentadas e resultado acumulado de −R$ 2.880,00**. Isso confirma que estratégias antigas entram no total mostrado como “Sessão”.
- O feed carrega somente **80 de 394 eventos do dia**. Nessa janela aparecem apenas **10 dos 40 encerramentos**, portanto o placar não representa o dia inteiro e pode iniciar um card pela tentativa final.
- As **102 tentativas gravadas** passaram na conferência aritmética: `saldo anterior + resultado = saldo posterior`, sem quebra de continuidade dentro de cada estratégia. O erro principal está na consolidação e apresentação, não na aritmética das tentativas.
- Pelas execuções completas do dia, há **40 operações, 15 ganhos, 25 perdas, taxa de 37,50% e resultado de −R$ 2.880,00**. Esses números não podem ser obtidos corretamente pelo array limitado atual.
- O agrupador abre operações a partir de resultado isolado e pode transformar uma fatia truncada em operação completa. Também depende da ordem de eventos com o mesmo horário e não possui um identificador persistido de operação.
- O contador usa as estratégias “prontas” salvas apenas no navegador; o botão usa `active` do banco. São fontes diferentes. As automáticas existem na lista, mas esse desacordo permite “0 prontas” com botão “Parar”.
- A linha de status usa `sticky` dentro do feed, enquanto os filtros vêm logo abaixo; essa combinação confirma a possibilidade de sobreposição.
- O gerador atual cruza duas regiões. Para `exact_numbers`, aposta na interseção em plenos; para `outside`, observa a interseção, mas aposta somente na primeira região. O nome não explica essa diferença.
- A exposição mostrada soma apenas a ficha por etapa e **não multiplica pela quantidade de apostas**. Exemplo real: ficha R$ 10,00 em 8 números com dois aumentos expõe R$ 560,00, não R$ 70,00.

## Decisão proposta: uma banca demo real por usuário

Criar uma carteira demo única por usuário, com:

- banca inicial;
- saldo atual;
- resultado desde o último reinício;
- data/hora do último reinício;
- atualização atômica e protegida contra operações simultâneas.

O motor continuará registrando desempenho por estratégia para comparação e escolha de sinais, mas `current_balance` da estratégia deixará de ser a fonte financeira exibida. Toda tentativa demo debitará ou creditará a carteira única dentro da mesma transação do resultado.

**Regras preservadas:** quantidade e multiplicador de tentativas, recomeços, proteção no zero, pagamentos e cálculo de ganho/perda não serão alterados. A mudança será somente na origem do saldo e no registro da operação. Antes de qualquer alteração adicional nessas regras, o trabalho será interrompido para nova aprovação.

## Implementação

### 1. Carteira única e reinício seguro

- Criar a tabela protegida de carteira demo, uma linha por usuário, com os campos acima e acesso somente ao dono.
- Migrar o saldo inicial de forma determinística: R$ 1.000,00 para quem ainda não possui carteira, sem somar as bancas fictícias das estratégias antigas.
- Ajustar o processamento demo para bloquear a carteira do usuário, validar fundos nela e aplicar exatamente o `profit` já calculado pelo motor.
- Manter `session_profit` por estratégia apenas como desempenho; não somá-lo para formar a banca do usuário.
- Criar uma ação transacional de **Reiniciar banca** que pausa operações, limpa estados pendentes, define saldo atual igual ao novo saldo inicial, zera o resultado da carteira e marca `reset_at`.
- Operações antigas continuarão disponíveis para auditoria, mas placar e “resultado da sessão” considerarão somente dados posteriores ao último reinício.

### 2. Operações completas e placar confiável

- Persistir um `operation_id` desde o sinal inicial até ganho ou perda final, mantendo o mesmo identificador durante tentativas e recomeços.
- Associar tentativas e atividades a esse identificador sem alterar quando ou quanto o motor aposta.
- Criar uma consulta protegida que devolva:
  - operações completas paginadas, já com tentativas ordenadas;
  - operação em andamento, sempre no topo;
  - placar agregado do dia inteiro, limitado por `reset_at`, nunca pelo limite visual do feed;
  - valores inicial/final e soma exata do resultado de cada operação.
- Fazer uma retrocompatibilidade controlada para o histórico atual: reconstruir somente operações que tenham início e encerramento comprovados; descartar cards incompletos por truncamento.
- Usar o horário de Brasília como corte de “hoje”, explicitamente no servidor.

### 3. Correção dos cards e conferência financeira

- Contar cada tentativa executada, atravessando recomeços; “após N tentativas” será o total exato de bolinhas.
- Marcar a tentativa final perdida em vermelho; pendente será azul apenas enquanto realmente aguarda resultado.
- Calcular o valor do card pela soma das tentativas da operação e mostrar o saldo final gravado no encerramento.
- Validar em cada card: `saldo inicial + resultado líquido = saldo após`; inconsistências não serão escondidas e aparecerão como aviso de auditoria.
- Criar testes com uma amostra anonimizada das operações reais auditadas, incluindo as sequências `entrada → tentativa 2 → tentativa 3`, ganhos após perda e recomeços.

### 4. Contador e comando global

- Usar somente o estado persistido no banco para contador e botão.
- Quando houver alguma estratégia ativa: **“N estratégias rodando”** e botão **Parar**.
- Quando nenhuma estiver ativa: **“N estratégias prontas”** e botão **Iniciar**.
- Persistir a seleção “pronta” por usuário, removendo a dependência do navegador.
- Exibir automáticas explicitamente na lista e no painel lateral, com tipo, mesa e estado atual.

### 5. Hierarquia e responsividade do relatório

- Remover o `sticky` interno da situação do robô e manter status, placar, título do feed e filtros em fluxo normal, sem sobreposição.
- Separar visualmente o placar do histórico e adicionar título próprio ao feed.
- Reorganizar cada card:
  1. status + valor;
  2. nome curto da estratégia + mesa amigável completa;
  3. frase do resultado;
  4. aposta e cobertura;
  5. tentativas e recomeços;
  6. detalhes técnicos recolhidos.
- Centralizar a formatação monetária em `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` para obter sempre `R$ 1.000,00`.
- Criar nomes amigáveis para as sete mesas demo, preservando os identificadores técnicos somente internamente.
- Mover “Somente uma operação por vez…” para ajuda contextual.
- Explicar junto aos campos: stop win pausa ao atingir o ganho definido; stop loss pausa ao atingir a perda definida.

### 6. Gerador com aposta fiel e exposição controlada

- Tornar **Apostas externas** o padrão do gerador, inclusive ao abrir a tela; números exatos ficam disponíveis somente por escolha explícita.
- Para apostas externas, analisar e gerar uma região real por estratégia (cor, par/ímpar, alto/baixo, dúzia ou coluna) e apostar exatamente nessa região da mesa.
- Nomear pelo padrão e alvo reais, por exemplo: **“3ª coluna após 4 ausências”**.
- Para números exatos, usar nome honesto e lista completa, por exemplo: **“8 números: 3, 9, 12…”**.
- Mostrar sempre a cobertura real: “cobre 12 de 37 números” ou “cobre 8 de 37 números”.
- Corrigir a exposição para `quantidade de fichas × ficha de cada etapa`, incluindo todas as tentativas e recomeços.
- Para estratégias automáticas, aplicar **aviso recomendado em 5%** e **limite máximo de 10% da banca para a exposição total da operação**. O gerador reduzirá a ficha-base para caber no limite; se nem a ficha mínima couber, não criará a estratégia e explicará o motivo. Isso não muda multiplicadores nem a sequência de tentativas.

## Validação

- Conferir com os dados reais que header, carteira, resultado da sessão, placar diário e soma dos cards são iguais após atualização e após nova operação.
- Reiniciar a banca e confirmar saldo inicial, resultado zero, placar zerado desde o reinício e ausência de estado pendente antigo.
- Validar todas as operações reais disponíveis: quantidade/cor das tentativas, recomeços, valor líquido e continuidade dos saldos.
- Testar filtros sem depender do limite visual e confirmar operação em andamento fixa no topo.
- Ligar/parar estratégias manuais e automáticas e conferir contador, botão e lista em tempo real.
- Gerar estratégias externas para cor, paridade, metade, dúzia e coluna; conferir alvo, rótulo, cobertura, pagamento e limite de exposição.
- Validar desktop e celulares 390×844 e 375×626, incluindo filtros visíveis, valores sem corte, cards legíveis e rolagem natural.
- Executar testes unitários, verificação de tipos, testes da consulta transacional e inspeção visual final.
