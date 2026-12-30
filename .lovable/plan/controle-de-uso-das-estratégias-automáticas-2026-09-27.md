# Controle de uso das estratégias automáticas

## Resultado
- Adicionar em **Estratégias** uma opção única para ativar ou desativar o uso de todos os modelos automáticos no modo atual.
- Manter as estratégias manuais disponíveis e funcionando normalmente.
- Salvar a escolha separadamente para Demo e Real, mantendo-a após atualizar ou reabrir a página.
- Ao desativar, pausar os modelos automáticos sem desligar o Bot nem interromper estratégias manuais.
- Ao ativar, deixar os modelos automáticos disponíveis novamente; se o Bot estiver ligado, eles retomam a análise.
- Novos modelos criados pelo gerador respeitarão essa escolha.

## Implementação técnica
- Guardar a permissão por usuário e modo na configuração protegida do Bot.
- Criar uma operação segura no banco que sincronize somente estratégias de origem automática.
- Aplicar a permissão nos caminhos que ligam o Bot e criam novos modelos, evitando reativação indevida.
- Exibir o controle no painel completo e na visão compacta.

## Validação
- Desativar automáticas com o Bot ligado e confirmar que as manuais continuam ativas.
- Recarregar e confirmar persistência separada entre Demo e Real.
- Criar um modelo com automáticas desativadas e confirmar que ele permanece pausado.
- Reativar e confirmar retomada dos modelos automáticos, sem enviar aposta Real durante o teste.
