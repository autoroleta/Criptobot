# Pop-up de oferta de migração

## Objetivo
Criar dentro do IA Roleta um pop-up comercial de alta conversão para migração de plano, sem alterar os demais produtos ou fluxos de compra.

## Regras de exibição
- Mostrar ao entrar no sistema, uma vez por sessão.
- Exibir somente para usuário autenticado com plano mensal ou anual e migração confirmada como elegível pelo servidor.
- Respeitar a regra atual da janela de migração: licença paga ativa e até 50% do período utilizado.
- Não mostrar para teste grátis, vitalício, licença vencida, usuário sem sessão ou assinante fora da janela.
- Aguardar o carregamento da conta e não disputar espaço com login, cadastro, tutorial, calibragem, bloqueio ou outro pop-up obrigatório.
- Manter o card e a página `/upgrade` atuais; o novo pop-up será um ponto adicional de conversão.

## Conteúdo e oferta
- Abrir com uma chamada direta: **“Você já pagou uma parte. Complete sua migração pagando só a diferença.”**
- Destacar que a condição existe enquanto a janela de migração daquela assinatura estiver ativa, sem cronômetro ou escassez falsa.
- Mostrar o plano atual e o percentual já utilizado.
- Plano mensal: destacar primeiro o vitalício por R$ 199 e oferecer também o anual por R$ 97, usando sempre os valores reais retornados pelo servidor.
- Plano anual: mostrar somente o vitalício por R$ 149, usando o valor real retornado pelo servidor.
- Reforçar os benefícios já existentes: valor pago convertido em desconto, ativação automática, acesso sem renovação no vitalício e Gerenci.app VIP quando aplicável.
- CTA principal forte para o vitalício e CTA secundário para o anual.
- Permitir fechar normalmente, sem impedir o uso do sistema.

## Experiência visual
- Criar um componente isolado para o pop-up, seguindo o visual escuro e neon do IA Roleta, com destaque dourado para o vitalício e verde para o anual.
- Layout compacto, legível e sem rolagem lateral; conteúdo deve caber no celular atual e adaptar-se ao desktop.
- Usar os controles de modal existentes, com fechamento por botão, toque fora e tecla Esc.
- Ao escolher uma oferta, fechar o pop-up comercial e abrir o checkout Cakto já existente, preservando o comportamento atual no celular e desktop.

## Implementação técnica
- Reutilizar `useRoletaUpgrade` como fonte única da elegibilidade, ofertas, preços e links; nenhuma decisão de direito à migração será feita apenas no navegador.
- Controlar “uma vez por sessão” com `sessionStorage`, registrando a exibição somente quando uma oferta elegível realmente for apresentada.
- Integrar o novo componente somente em `Roleta.tsx`, com mudanças estruturais mínimas.
- Adicionar apenas os textos necessários ao sistema de traduções atual, mantendo pt-BR como idioma principal.
- Não alterar Cakto, webhooks, licenças, preços, `/upgrade`, outros jogos ou páginas.

## Validação
- Confirmar que mensal elegível vê vitalício + anual apenas uma vez na sessão.
- Confirmar que anual elegível vê apenas vitalício uma vez na sessão.
- Confirmar que vitalício, teste, vencido e plano acima de 50% não veem o pop-up.
- Confirmar que fechar não bloqueia o sistema e que cada CTA abre o checkout correto.
- Conferir visualmente em celular 375×626 e desktop, além de validar o build e os erros do navegador.
- Não publicar sem solicitação.
