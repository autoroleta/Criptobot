# Catalogador Pragmatic e operação automática

## Objetivo
Transformar o IA Roleta em um catalogador em tempo real das mesas Pragmatic, usando o coletor já executado na VPS. Cada mesa manterá seus 500 resultados mais recentes, alimentará análises probabilísticas e poderá ser habilitada separadamente para o AutoRoleta em modo demonstração ou real.

## Estado confirmado
- O recebimento atual aceita apenas nome da roleta, número, cor, dealer e foto do dealer.
- O banco já atualiza o catálogo e o AutoRoleta em tempo real quando um resultado entra.
- A tela administrativa já descobre mesas pelos resultados recebidos e calcula frequências simples.
- Ainda não existe retenção de 500 resultados por mesa; hoje o histórico pode crescer continuamente.
- As credenciais da VPS foram renovadas no armazenamento seguro.

## Implementação

### 1. Descoberta e conexão com a VPS
- Criar uma ponte administrativa protegida para consultar o catalogador existente na VPS.
- Validar conexão, processo ativo, versão e horário da última coleta.
- Buscar o inventário real de mesas Pragmatic retornado pela VPS, incluindo identificador técnico, nome comercial, status e última rodada.
- Exibir essa lista no painel para você marcar quais mesas serão conectadas ao AutoRoleta. Nenhuma mesa será ativada automaticamente antes da sua escolha.

### 2. Catálogo completo das mesas
- Criar cadastro próprio de mesas com provedor, identificador da VPS, nome, status online/offline, dealer atual, última rodada, última comunicação e indicação de uso no AutoRoleta.
- Ampliar cada resultado com identificador único da rodada, horário original da casa, mesa, número, cor, dealer e dados extras recebidos da VPS.
- Guardar também o conteúdo original recebido para auditoria, sem depender dele para a operação normal.
- Evitar rodadas duplicadas por identificador da mesa e da rodada.

### 3. Retenção dos últimos 500 resultados
- Ao inserir uma nova rodada, apagar somente os resultados excedentes daquela mesa.
- Manter exatamente os 500 mais recentes por mesa, com índice adequado para leitura e limpeza rápidas.
- Preservar os registros de sinais, apostas e auditoria do AutoRoleta, mesmo quando o resultado bruto mais antigo sair da janela.

### 4. Ingestão segura e monitoramento
- Atualizar o recebimento para aceitar lotes e eventos individuais da VPS com validação rigorosa.
- Manter autenticação por chave compartilhada, registrar rejeições e impedir dados fora do padrão da roleta europeia.
- Mostrar no painel: mesas online, última rodada, atraso da coleta, quantidade armazenada e falhas recentes.
- Sinalizar mesa offline quando parar de enviar resultados dentro do intervalo esperado.

### 5. Padrões probabilísticos
- Calcular padrões por mesa somente sobre os dados reais disponíveis, até 500 rodadas.
- Incluir frequências, ausências, sequências, repetição, vizinhos da roda, dúzias, colunas, cor, paridade e alto/baixo.
- Fazer teste retrospectivo por estratégia e janela, exibindo amostra, acertos, perdas, retorno observado e confiança estatística.
- Exigir amostra mínima e bloquear operação quando os dados estiverem atrasados ou insuficientes.
- Não apresentar probabilidade histórica como garantia de resultado futuro.

### 6. AutoRoleta em demonstração e real
- Criar seleção explícita por mesa: desligada, demonstração ou real.
- Em demonstração, simular entradas, gales, ciclos, saldo e resultado sem enviar aposta à casa.
- Em real, reutilizar a execução e auditoria existentes, mas somente para mesas autorizadas e saudáveis.
- Aplicar as configurações atuais de ficha, gales, ciclos, limites, stop win e stop loss nos dois modos.
- Salvar estratégia, probabilidade calculada, janela analisada e motivo de cada entrada junto ao relatório.

### 7. Painel do catalogador
- Organizar a tela por mesas Pragmatic, com busca, estado ao vivo, últimos resultados e quantidade armazenada.
- Adicionar visão detalhada da mesa com todos os dados recebidos, padrões encontrados e desempenho retrospectivo.
- Incluir o controle de conexão ao AutoRoleta somente para administradores.
- Após a primeira sincronização, apresentar a lista real de roletas para sua decisão antes de habilitar apostas.

## Segurança e validação
- Acesso à descoberta/configuração restrito ao administrador e validado no servidor.
- Credenciais e chaves nunca serão enviadas ao navegador nem gravadas no código.
- Alterações de banco terão permissões explícitas e políticas de acesso.
- Validar ingestão duplicada, retenção por mesa, atualização em tempo real, modo demonstração sem apostas, bloqueios do modo real e funcionamento da lista no computador e celular.

## Entrega em duas decisões
1. Conectar e sincronizar a VPS; então apresentar a lista real das mesas Pragmatic.
2. Após você escolher as mesas, habilitar somente as selecionadas no AutoRoleta e concluir os testes demo/real.
