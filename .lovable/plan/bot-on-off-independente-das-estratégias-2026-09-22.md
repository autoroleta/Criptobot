# Bot ON/OFF independente das estratégias

## Resultado
- Trocar o botão principal por um controle claro `Bot ON` / `Bot OFF`, sem exibir quantidade de estratégias.
- Permitir ligar o bot mesmo quando a lista estiver vazia.
- Manter essa escolha salva por usuário e por modo, inclusive após atualizar ou reabrir a página.
- Quando uma estratégia pronta for criada enquanto o bot estiver ligado, ativá-la automaticamente.
- Ao desligar, pausar as estratégias em execução; ao ligar, iniciar as estratégias prontas existentes e ficar aguardando as próximas.

## Implementação técnica
- Criar uma configuração protegida no banco para o estado global do bot, com acesso apenas do próprio usuário.
- Criar uma operação única no banco para ligar/desligar o bot e sincronizar as estratégias prontas sem depender da quantidade atual.
- Ajustar a criação automática para respeitar o estado global do bot.
- Atualizar a tela em tempo real e substituir os textos `Iniciar N` / `Parar todas` por `Bot OFF` / `Bot ON`.
- Preservar carteira, pagamentos, progressões, liquidação e o bloqueio de uma operação por vez.

## Validação
- Testar ligar com lista vazia, recarregar a página e confirmar que o estado continua ligado.
- Criar uma estratégia pronta com o bot ligado e confirmar ativação automática.
- Desligar e confirmar que as estratégias param, sem alterar banca ou histórico.
- Conferir desktop e celular, testes automatizados e estado do aplicativo.
