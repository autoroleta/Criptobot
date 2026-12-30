# Ajuste do rodapé da SPA para não ficar travado na tela

## Objetivo
Fazer com que o rodapé da SPA (mensagem do Ministério da Fazenda/SPA Brasil) fique no final do conteúdo de cada página, aparecendo naturalmente quando o usuário rolar, em vez de permanecer fixo/visível na parte inferior da viewport.

## Escopo
Todas as páginas que já renderizam `<SpaFooter>`:
- App: `Index.tsx`, `Aviator.tsx`, `Roleta.tsx`, `Admin.tsx`, `AdminLogin.tsx`, `Chat.tsx`
- Landings: `Landing.tsx`, `AviatorLanding.tsx`, `RoletaLanding.tsx`, `RoletaLandingGlobal.tsx`
- Utilitárias: `RedirectPage.tsx`, `ComprarRedirect.tsx`

## Alterações técnicas
1. Remover o comportamento que prende o rodapé na viewport:
   - Em páginas com wrapper `min-h-screen flex flex-col` + `<main className="flex-1">`, retirar `flex flex-col` do wrapper e `flex-1` do `<main>`, permitindo que o `<SpaFooter>` flua após o conteúdo.
   - Garantir que `SpaFooter` continue sem `fixed`, `sticky`, `bottom-0` ou classes equivalentes.
2. Preservar o conteúdo e os estilos existentes:
   - Não alterar cores, texto, badges, variantes, CTAs, layout interno dos componentes nem lógica de negócio.
   - Manter o modo `compact` onde já está definido.
3. Ajustar landings que usam `overflow-hidden` no wrapper raiz, caso isso impeça o scroll natural até o rodapé.
4. Verificar e ajustar, se necessário, o espaçamento entre o conteúdo e o rodapé para não ficar colado.

## Validação
- `npx tsgo --noEmit`
- `npm run build` (ou build automático)
- Playwright/Preview: abrir pelo menos `/`, `/roleta`, `/aviator`, `/admin`, `/oferta` e `/roleta/oferta` em mobile e desktop, confirmar que o rodapé só aparece ao rolar até o final da página e não fica sobreposto ao conteúdo inicial.

## Fora de escopo
- Não alterar texto, cores, badges ou conteúdo do rodapé.
- Não modificar `SpaFooter.tsx` em si, salvo se for necessário remover alguma classe de posicionamento.
- Não publicar/deployar neste estágio (a menos que solicitado depois).
