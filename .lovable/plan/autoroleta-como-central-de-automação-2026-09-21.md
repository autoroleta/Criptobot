# AutoRoleta como central de automação

## Objetivo
Refazer a tela do AutoRoleta para o usuário montar sua estratégia, conectar a conta da casa e acompanhar todas as decisões e entradas em tempo real, com uma hierarquia simples e segura.

## Experiência principal
- Transformar a tela em uma central de operação com quatro etapas visíveis: **Estratégia**, **Gestão**, **Casa de aposta** e **Operação ao vivo**.
- Manter a mesa/race em destaque e torná-la interativa para selecionar números e setores usados na leitura da estratégia.
- Permitir escolher o tipo de aposta: dúzia, coluna, ímpar/par, alto/baixo, zero, vermelho/preto e números exatos.
- Mostrar um resumo claro da estratégia montada antes de ativar a automação.
- Organizar ficha, gales, multiplicador, ciclos e proteção no zero em controles compactos, com validações e limites claros.
- Oferecer as casas **ApostaOnline**, **1win** e **Betina.bet**, seguidas por e-mail, senha e botão **Conectar**.
- Após conectar, mostrar estado da conexão, saldo ou a mensagem de erro recebida.
- Exibir relatório contínuo em linguagem simples: leitura da mesa, padrão encontrado, espera, entrada, gale, ciclo, ganho, perda, recusa e parada.
- Manter uma parada de emergência sempre acessível.

## Organização visual
- Cabeçalho compacto com estado do sistema, saldo e botão de ativação.
- Área principal com a race/table grande e seleção de padrões.
- Painel lateral para gestão da estratégia e conexão com a casa.
- Faixa inferior dedicada ao relatório ao vivo e últimas entradas.
- Preservar o visual escuro neon do IA Roleta, reduzindo ruído e reforçando estados por cor e ícones.
- Adaptar a composição para celular sem sobreposição, mantendo os controles essenciais acessíveis.

## Detalhes técnicos
- Reaproveitar a configuração, saldo, execução, relatório em tempo real e parada já existentes.
- Persistir no navegador a casa, o tipo de aposta e as seleções da race, para não perder a estratégia ao sair e voltar.
- Enviar a casa escolhida junto das credenciais no fluxo de conexão existente.
- Validar e-mail, senha e valores antes de qualquer chamada; nunca registrar ou exibir a senha.
- Manter as chaves técnicas do robô fora da experiência principal, sem removê-las do sistema.
- Não alterar as regras de apostas, gales, ciclos ou liquidação já existentes nesta etapa.

## Validação
- Conferir conexão com sucesso, saldo, erro de conexão e atualização manual.
- Conferir seleção de cada tipo de aposta e persistência ao recarregar.
- Conferir ativação, parada de emergência, relatório ao vivo e últimas entradas.
- Revisar a tela em desktop e celular e confirmar ausência de erros na prévia.
