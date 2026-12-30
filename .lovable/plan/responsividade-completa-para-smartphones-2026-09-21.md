# Responsividade completa para smartphones

## Objetivo
Eliminar cortes, informações escondidas e bloqueios de rolagem nas telas do IA Roleta em celulares, preservando o visual e todas as regras atuais.

## Implementação
- Corrigir a base global para permitir rolagem vertical natural, gestos de toque e largura segura em qualquer telefone.
- Remover a rolagem interna e os bloqueios de altura da tela principal da Roleta, deixando a página crescer e rolar normalmente no celular.
- Ajustar o AutoRoleta para cabeçalho, abas, etapas, mesa de apostas, cards, filtros e botões caberem ou rolarem de forma explícita em telas estreitas.
- Corrigir o painel administrativo: menu móvel, conteúdo, gráficos, tabelas e formulários sem vazamento horizontal nem conteúdo inacessível.
- Corrigir páginas públicas e modais que usam altura fixa ou escondem conteúdo, incluindo Comunidade, ofertas, acesso, compra e upgrade.
- Manter scroll horizontal apenas dentro de elementos que realmente precisam dele, como tabelas largas e a mesa de apostas, sem travar a rolagem vertical da página.

## Validação
- Verificar as rotas principais em 390×844 e 375×626: `/roleta`, `/roleta/manual`, `/admin`, `/admin/login`, `/oferta`, `/oferta-global`, `/comunidade` e `/upgrade`.
- Confirmar rolagem até o fim, ausência de cortes laterais e acesso a botões, formulários, cards e rodapés.
- Validar AutoRoleta em todas as abas e o painel administrativo em suas seções principais.
- Rodar os testes existentes e confirmar a compilação sem erros.
