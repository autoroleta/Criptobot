# Landing page da Comunidade IA Roleta

## Objetivo
Criar somente a nova rota `https://iaroleta.com/comunidade`, mobile first e focada em levar o visitante à comunidade gratuita no WhatsApp, sem venda, promessa de lucro ou alteração no funcionamento das páginas atuais.

## Página e experiência
- Criar uma página isolada, sem menu e sem reutilizar fluxos comerciais da oferta atual.
- Manter a identidade oficial do IA Roleta: logo existente, fundo escuro, verde tecnológico, tipografia e detalhes de dados já usados pelo produto.
- Usar o print enviado apenas como referência de clareza e força do CTA, sem copiá-lo nem incorporá-lo como imagem.
- Construir a primeira dobra com:
  - logo IA Roleta;
  - badge “Comunidade gratuita”;
  - headline versão A, com “Milhares de resultados” em destaque;
  - subheadline aprovada;
  - demonstração leve do fluxo Resultados → Catalogador → Análise → Backtest → IA;
  - CTA grande e imediatamente utilizável.
- A demonstração será criada com elementos visuais do próprio sistema, sem resultados, percentuais ou estatísticas fictícias e sem carregar componentes pesados da plataforma.
- Criar as seções solicitadas: Como funciona, O que você vai acompanhar, Curiosidade, Demonstração e CTA final.
- Na demonstração, usar um painel elegante baseado na interface real. Não haverá botão de play enquanto não existir vídeo real.
- Adicionar barra de CTA compacta no mobile somente após o início da rolagem.
- Rodapé com os três avisos de maioridade, resultados históricos e jogo responsável.
- Todos os CTAs apontarão exclusivamente para o link informado da comunidade no WhatsApp.

## Rastreamento e atribuição
- Reutilizar o rastreamento existente de visitas, que já registra a rota e os parâmetros UTM no domínio IA Roleta.
- Criar um módulo isolado de analytics da comunidade para:
  - preservar `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` e `fbclid` durante a sessão e também no navegador para uma futura ligação com cadastro e compra;
  - registrar `community_page_view`, `community_cta_click` e `community_whatsapp_click` com sessão, posição do CTA e parâmetros de campanha;
  - distinguir claramente clique no WhatsApp de entrada confirmada no grupo;
  - disparar `community_whatsapp_click` antes do redirecionamento;
  - chamar `Lead` apenas quando um Meta Pixel válido já estiver disponível, sem instalar ou duplicar Pixel agora.
- Criar uma tabela dedicada de eventos da comunidade com permissões apenas de inserção anônima e leitura administrativa, mantendo os dados mínimos necessários para o funil.
- Não alterar o cadastro nem as compras atuais. A atribuição futura até cadastro/compra ficará preparada pelos parâmetros persistidos, mas a associação entre jornadas não será declarada como concluída nesta entrega.

## Consentimento de anúncios
- Aplicar a opção escolhida: sem aviso de consentimento.
- Consultar a região pela origem do próprio site, com tempo limite curto.
- Bloquear chamadas de Meta Pixel em regiões que exigem consentimento e também quando a região não puder ser determinada.
- Fora dessas regiões, permitir o evento somente se o Pixel já estiver configurado no projeto no futuro.
- A medição interna da página continua funcionando sem enviar dados ao Meta Pixel.

## Metadados e compartilhamento
- Definir no navegador da rota:
  - título: “Comunidade IA Roleta | Inteligência Artificial e Análise de Dados”;
  - descrição: “Acompanhe gratuitamente análises, testes, padrões e demonstrações do IA Roleta.”;
  - URL canônica da rota e metadados sociais com a identidade IA Roleta.
- Reutilizar a imagem social oficial já existente em `iaroleta.com`, sem qualquer referência ao Lovable.
- Preservar os metadados das demais páginas.
- Limitação confirmada: este projeto é uma aplicação estática; o título específico da rota será aplicado no navegador, enquanto crawlers sociais que não executam JavaScript continuarão lendo a imagem e identidade IA Roleta do cabeçalho global. Não alteraremos o título global porque isso mudaria as páginas existentes.

## Performance e responsividade
- Não adicionar biblioteca visual pesada, vídeo automático ou imagem grande.
- Usar CSS e ícones já disponíveis, animações sutis com respeito à preferência de movimento reduzido e carregamento tardio abaixo da primeira dobra.
- Garantir CTA quase na largura total no celular, texto legível, mockup útil e ausência de rolagem horizontal.
- Validar em 375 px, 390 px, 430 px, tablet e desktop.

## Integração mínima
- Criar os novos arquivos da página, seus componentes e seu módulo de analytics em uma pasta própria.
- Adicionar apenas uma importação e uma rota `/comunidade` ao roteamento atual.
- Não alterar Roleta, Aviator, Mines, BacBo, oferta, checkout, licenças, cadastro, preços ou qualquer outra página.

## Verificação final
- Abrir `/comunidade` diretamente e testar todos os CTAs.
- Confirmar a ordem dos eventos antes da saída para o WhatsApp e a captura de UTMs/fbclid.
- Confirmar o bloqueio de Meta em região regulada ou desconhecida.
- Conferir headline, demonstração e CTA na primeira dobra dos três celulares solicitados.
- Verificar console, rede, rolagem horizontal, acessibilidade básica e carregamento.
- Confirmar que não existe referência visual ao Lovable e que as páginas existentes permanecem inalteradas.
- Não publicar.
