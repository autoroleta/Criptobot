# Correção técnica do motor de operações do AutoRoleta

## Diagnóstico confirmado

- O motor demo atualmente calcula o pagamento em `iautobet_demo_payout_multiplier(text)`. Ele reconhece `choice:duzia_1`, `choice:duzia_2` e `choice:duzia_3`, mas as estratégias reais gravam `choice:1a_duzia` e `choice:3a_duzia`.
- `process_iautobet_demo_result()` registra “Chave de aposta desconhecida”, porém continua o processamento, calcula retorno zero e grava a tentativa como perda. Essa é a origem direta do erro comercial.
- Existem hoje seis operações com erro de alias de dúzia. A pré-auditoria já comprovou duas divergências de R$ 96,00: a operação da 3ª dúzia com 36/34/33 e uma operação da 1ª dúzia cuja entrada saiu 4. O levantamento final será produzido pela nova rotina, sem alterar esses registros.
- A resolução demo usa os números gravados dentro de `bet_items`; a execução real converte rótulos/números em códigos da mesa em `iautobetOutside.ts`. Há regras equivalentes espalhadas entre SQL, execução real, geração de estratégias e simuladores.
- O relatório do banco considera perda definitiva quando a última tentativa gravada coincide com o último Gale configurado. O agrupador alternativo do front ainda pode inferir perda de um evento `red` isolado quando não encontra continuação.
- Há uma operação confirmada com prejuízo realizado de R$ 33,00, evento terminal de cancelamento e sem `loss_completo`. Ela precisa permanecer financeiramente em −R$ 33,00, mas não deve contar como perda completa.

## Resultado esperado

- Dúzias e colunas resolvidas corretamente para todos os números de 0 a 36.
- `choice:1a_duzia`, `choice:2a_duzia`, `choice:3a_duzia` e aliases históricos normalizados antes de qualquer cálculo.
- Chave desconhecida bloqueia a liquidação, gera erro auditável e não movimenta a banca nem avança Gale.
- Vitória encerra a operação uma única vez, sem criar tentativa posterior.
- Perda completa, cancelamento e operação incompleta tornam-se estados distintos; o resultado financeiro realizado permanece independente do estado estatístico.
- Histórico preservado e acompanhado por relatório de divergências, sem correção automática.

## Implementação

### 1. Núcleo canônico de apostas

- Criar um resolvedor central com identificadores canônicos para números exatos, zero, dúzias, colunas, cores, paridade e metades.
- Definir no núcleo:
  - 1ª dúzia: 1–12; 2ª: 13–24; 3ª: 25–36;
  - 1ª coluna: 1,4,…,34; 2ª: 2,5,…,35; 3ª: 3,6,…,36;
  - zero fora de todas as dúzias e colunas.
- Criar `normalizeBetChoice` com os aliases atuais e históricos, preservando o valor original para auditoria.
- Usar a mesma matriz canônica no TypeScript compartilhado pela execução real e nos utilitários do app. No banco, criar funções equivalentes de normalização, números vencedores e payout, validadas contra a mesma matriz de contrato de 37 números.
- Substituir os mapas locais de dúzia/coluna pelos resolvedores centrais sem mudar payouts de 36x, 3x e 2x.

### 2. Liquidação segura no modo demo

- Atualizar `process_iautobet_demo_result()` para normalizar todas as chaves antes de calcular stake, acerto ou retorno.
- Validar toda a aposta antes de escrever execução ou movimentar a carteira. Se qualquer chave for desconhecida:
  - registrar erro estruturado com operação, estratégia, chave original, mesa, tentativa, número e horário;
  - marcar a operação como bloqueada para resolução;
  - não registrar perda, não alterar saldo, não preparar Gale e não descartar a estratégia.
- Resolver o acerto pelos números do identificador canônico, sem confiar em arrays históricos divergentes.
- Preservar a proteção no zero e sua matemática atual: custo adicional configurado; 36x sobre a ficha de proteção quando sair zero.
- Tornar o encerramento vencedor idempotente: limpar a etapa pendente na mesma transação e impedir execução, reserva ou evento posterior para o mesmo `operation_id`.
- Enriquecer `detail` e os eventos com os campos técnicos pedidos, incluindo chave original/normalizada, retorno bruto, lucro líquido, saldos e estado final.

### 3. Máquina de estados e estatísticas

- Introduzir estados explícitos da operação no relatório: `pending`, `active`, `green`, `red`, `cancelled`, `incomplete` e `blocked` para erro de interpretação.
- Definir `red` somente quando existe evidência terminal de que todas as tentativas configuradas foram resolvidas como perdas.
- Classificar como `incomplete` a operação que possui uma ou mais tentativas financeiras resolvidas, mas terminou/interrompeu antes da resolução terminal prevista.
- Manter `cancelled` para cancelamentos sem tentativa financeira resolvida; cancelamentos após perda realizada serão `incomplete`.
- Somar o lucro/prejuízo de todas as tentativas efetivamente liquidadas independentemente do estado, mas excluir `cancelled`, `incomplete` e `blocked` dos contadores de acertos/perdas completas.
- Atualizar relatório do banco, tipos, agrupador e feed para não inferirem `red` pelo sinal do lucro nem por uma perda isolada.

### 4. Auditoria histórica sem escrita

- Criar uma função protegida de auditoria somente leitura que reprocessa as entradas históricas com o novo resolvedor.
- Para cada operação, parar a simulação recalculada no primeiro Green/Empate correto e desconsiderar Gales que não deveriam ter ocorrido.
- Comparar resultado e estado originais com os recalculados, além da sequência de saldos, sem atualizar carteira, execuções ou atividades.
- Entregar relatório com `operationId`, estratégia, mesa, escolhas, números, resultado/status/saldo original e recalculado, diferença financeira e motivo.
- Executar a auditoria sobre as 72 operações/145 entradas e informar a quantidade e a lista completa das divergências.

### 5. Testes obrigatórios

- Testes de contrato para cada número de 0 a 36 contra as três dúzias, três colunas e proteção zero.
- Testes de todos os aliases aceitos e de chave desconhecida bloqueada sem perda, Gale ou alteração de banca.
- Casos de fronteira 0, 1, 12, 13, 24, 25 e 36, além de 33/34/36 na 3ª dúzia.
- Regressão permanente da operação #8: `choice:3a_duzia`, R$ 10 + R$ 1, número 36 → Green, +R$ 19 e nenhum Gale.
- Fluxos: vitória na entrada, no Gale 1, no Gale 2, perda após todas as tentativas e interrupção após perda parcial.
- Idempotência do Green, continuidade `saldo anterior + resultado líquido = saldo posterior` e continuidade entre entradas consecutivas.
- Teste transacional no banco, com rollback, cobrindo o trigger real de ingestão e confirmando que um Green não gera eventos posteriores.

## Validação final

- Rodar todos os testes unitários e de regressão, verificação TypeScript e compilação.
- Executar as verificações protegidas do banco e revisar funções relacionadas, gatilhos e permissões da migração.
- Validar no preview que Green, Perda, Cancelada e Incompleta aparecem corretamente e que o placar não conta operações incompletas como perdas.
- Inspecionar console, erros de execução e requisições após a mudança.
- Entregar relatório técnico com causa exata, arquivos/funções alterados, migração aplicada, testes e resultados, além do relatório completo de divergências históricas.

## Limites preservados

- Não alterar payouts brutos, multiplicadores, quantidade de Gales, ciclos, regras comerciais ou a carteira única.
- Não reescrever nem corrigir automaticamente o histórico.
- Aplicar alterações de banco por migração versionada, com permissões restritas e funções de auditoria sem capacidade de escrita.
