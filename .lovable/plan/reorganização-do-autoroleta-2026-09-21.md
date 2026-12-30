# Reorganização do AutoRoleta

## Objetivo
Reorganizar somente a apresentação e a navegação de `src/pages/RoletaAutomato.tsx`, preservando integralmente as regras atuais, os hooks, o banco, as funções e o tema escuro neon.

## 1. Cabeçalho e navegação
- Criar um cabeçalho fixo e compacto com voltar, marca AutoRoleta, seletor Demo/Real, saldo, resultado da sessão e contador de estratégias marcadas.
- Manter o modo Real desabilitado com “Em breve”.
- Substituir os controles gerais concorrentes por um único botão **Iniciar/Parar**.
- **Iniciar** ativa somente as estratégias previamente marcadas pelos switches da biblioteca; sem nenhuma marcada, exibe um aviso com ação para abrir **Minhas estratégias**.
- **Parar** pausa todas as estratégias ativas do modo atual, funcionando como parada de emergência.
- No celular, manter o botão geral fixo no rodapé.
- Remover a faixa de métricas e o banner grande do modo de operação.

## 2. Três abas principais
- Adicionar as abas roláveis **Operar**, **Criar estratégia** e **Minhas estratégias** logo abaixo do cabeçalho.
- Abrir em **Criar estratégia** quando não houver estratégia salva; caso contrário, abrir em **Operar**.
- Manter no cabeçalho o texto de estado, por exemplo: “3 estratégias prontas”.

## 3. Aba Operar
- Unificar o acompanhamento em um feed ao vivo com horário, mesa, mensagem, resultado GREEN/RED e saldo quando disponível.
- No Demo, alimentar o feed com a atividade das estratégias; no Real, combinar o relatório atual e as execuções já disponíveis.
- Exibir na lateral as estratégias ativas com nome, resumo curto, saldo/resultado e switch individual.
- Mostrar a **Banca virtual** somente no Demo, com banca inicial e ação de reiniciar.
- Transformar o aviso de operação única em texto discreto.
- Remover a seção separada “Últimas entradas” e eliminar saldos, resultados e resumos duplicados.
- No Real, reservar o painel de conexão da casa apenas para esta aba ou para o fluxo de Iniciar, sem expor a senha.

## 4. Aba Criar estratégia
Organizar a criação em um stepper de quatro passos, com progresso, **Voltar** e **Próximo**:

1. **Padrão** — nome, modo de leitura, quantidade e mesa; todos os cliques alimentam somente o padrão de leitura, mostrado em chips abaixo da mesa.
2. **Entrada** — mesma mesa; todos os cliques alimentam somente a aposta. Remover o seletor manual entre leitura e aposta e seus avisos redundantes.
3. **Gestão** — mostrar diretamente apenas Ficha, Gales, Ciclos e uma Exposição total calculada ao vivo. Colocar multiplicadores, limite por rodada, proteção no zero e seus multiplicadores em **Avançado**, recolhível.
4. **Mesas e revisão** — selecionar as roletas, mostrar uma única frase-resumo e oferecer **Salvar** e **Salvar e ativar**.

- Impedir o avanço quando faltar o mínimo exigido em cada passo, reaproveitando as validações atuais.
- **Salvar e ativar** salva a estratégia e deixa seu switch marcado; o botão geral continua sendo o responsável por iniciar o conjunto marcado.
- Editar uma estratégia pela biblioteca abre o stepper com os dados existentes.
- Preservar a persistência atual no navegador e no backend, sem mudar seus formatos.

## 5. Aba Minhas estratégias
- Reorganizar a biblioteca em uma lista limpa com abrir/editar, switch de seleção, excluir e tag **AUTO** nas estratégias automáticas.
- Tratar o switch como seleção do conjunto pronto para iniciar; o estado geral é comandado exclusivamente pelo botão do cabeçalho.
- Manter estratégias automáticas protegidas conforme o comportamento atual.
- Mover o **Gerador automático** para esta aba.
- Dar ao gerador sua própria seleção visual de mesas, independente da seleção do passo 4, usando as ações já expostas pelo hook.
- Manter Ligar/Pausar e o progresso por mesa já existentes.

## 6. Direção visual e responsividade
- Preservar o tema escuro neon, reduzindo bordas, caixas, ícones decorativos e rótulos pequenos em caixa alta.
- Usar espaçamento e fundos sutis para hierarquia, sem cards aninhados.
- Garantir texto de pelo menos 12px.
- Aplicar a cor primária sempre ao padrão/leitura e a secundária sempre à entrada/aposta.
- Adaptar o stepper para coluna no celular e manter abas horizontais roláveis.
- Conferir que nenhum texto, controle ou painel se sobreponha em desktop ou celular.

## Detalhes técnicos e limites
- Concentrar a mudança em `RoletaAutomato.tsx`; extrair componentes visuais pequenos apenas se o tamanho da tela exigir, sem modificar contratos existentes.
- Reutilizar `useAutomato`, `useAutoStrategies`, `useAutoStrategyGenerators` e `useRoletaTables` exatamente como estão.
- Não alterar regras de apostas, gales, ciclos, liquidação, prioridade, operação única, funções, banco ou integrações.
- Derivar o destino dos cliques da etapa atual do stepper, sem criar uma nova regra de negócio.
- Usar os componentes e tokens visuais existentes.

## Validação
- Criar, percorrer os quatro passos, salvar e editar uma estratégia.
- Confirmar que **Salvar e ativar** marca a estratégia sem iniciar outras não marcadas.
- Confirmar que **Iniciar** liga somente as marcadas, avisa quando nenhuma estiver marcada e leva à biblioteca.
- Confirmar que **Parar** pausa todas as ativas do modo atual.
- Validar o switch individual, o contador “estratégias prontas”, o gerador Ligar/Pausar e sua seleção de mesas.
- Validar feed ao vivo, reinício da banca e persistência atual.
- Conferir a tela em desktop e celular, incluindo abas roláveis, stepper em coluna e botão geral fixo.
- Verificar testes existentes, erros de execução e compilação sem alterar a lógica protegida.
