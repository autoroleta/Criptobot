# Gerador automático para todas as áreas da roleta

## Objetivo
Fazer o gerador analisar igualmente **cores, baixo/alto, ímpar/par, dúzias e colunas**, criando somente as estratégias com melhor desempenho estatístico no histórico de cada mesa.

## Correção do gerador
- Remover o favorecimento atual de colunas e dúzias causado pela comparação desigual entre áreas de 12 e 18 números.
- Parar de escolher a aposta pela ordem do nome da área; a área apostada será a que obtiver a melhor pontuação validada.
- Comparar cada área com sua probabilidade-base real na roleta europeia, incluindo o efeito do zero.
- Avaliar separadamente os quatro tipos escolhidos:
  - **Ausência:** distância desde a última ocorrência comparada ao comportamento histórico.
  - **Repetição:** sequências consecutivas acima do comportamento esperado.
  - **Alternância:** trocas recorrentes entre os dois lados de cor, paridade e baixo/alto.
  - **Combinações:** confirmação por duas áreas, mantendo apenas uma aposta principal por operação.
- Ran­quear todos os candidatos juntos e criar somente os melhores que passarem pelos critérios mínimos; nenhuma família terá vaga garantida artificialmente.

## Validação estatística
- Separar o histórico da mesa em uma janela de análise e outra de validação, evitando aprovar um padrão apenas porque funcionou nos mesmos giros usados para descobri-lo.
- Normalizar a pontuação pela cobertura e probabilidade-base de cada aposta, para comparar de forma justa 18/37 e 12/37.
- Registrar em cada estratégia automática a família, o tipo de padrão, a amostra, a taxa observada, a taxa-base e a pontuação de confiança.
- Quando nenhuma estratégia tiver evidência suficiente, o gerador continuará aguardando novos resultados em vez de criar uma aposta fraca.

## Apresentação
- Mostrar nas estratégias automáticas uma descrição clara, por exemplo: “Preto após ausência”, “Alto em alternância” ou “2ª dúzia confirmada por ímpar”.
- Exibir a área apostada e o padrão usado, sem termos técnicos de cálculo na tela principal.
- Manter o gerador configurado como “Apostas externas”; ele escolherá automaticamente entre todas as áreas externas elegíveis.

## Segurança das regras atuais
- Preservar ficha, proteção no zero, pagamentos 36x/3x/2x, gales, ciclos, stop win, stop loss, carteira única e liquidação existentes.
- Preservar uma única operação por vez por usuário e modo.
- Cada estratégia gerada continuará tendo uma única aposta principal; combinações serão usadas para confirmar o sinal, não para abrir apostas paralelas.
- Não alterar nem reclassificar o histórico já registrado.

## Implementação técnica
- Atualizar a função do gerador no banco por uma nova migração, mantendo bloqueio e substituição automática após perda completa.
- Armazenar os novos dados de auditoria no campo de metadados já existente, sem criar dependência de dados antigos.
- Ajustar os rótulos do painel para refletir família e padrão gerados.
- Criar testes determinísticos com históricos sintéticos cobrindo vermelho/preto, baixo/alto, ímpar/par, três dúzias e três colunas nos quatro tipos de padrão.
- Testar que o ranking não depende da ordem alfabética, que compara probabilidades de 12/37 e 18/37 corretamente e que nenhuma estratégia abaixo do limite é criada.
- Executar testes de regressão do motor financeiro e validar no banco, sem sobrescrever operações anteriores.
