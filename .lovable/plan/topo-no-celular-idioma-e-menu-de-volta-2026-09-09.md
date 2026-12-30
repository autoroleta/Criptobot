# Topo no celular: idioma e menu de volta

## O problema confirmado

No celular (tela de 375 px de largura), a barra de cima tenta encaixar 536 px de conteúdo em 375 px. Como a barra não deixa o conteúdo "vazar" nem rolar de lado, o que fica no fim da fila — a bandeirinha de idioma e o botão de menu (três risquinhos) — é empurrado para fora da tela e some.

Hoje, no celular, a barra tenta mostrar tudo isto ao mesmo tempo, lado a lado:
o nome IA ROLETA, o selo "3 GRÁTIS" (ou "Liberado" / "Teste encerrado"), o "NÍVEL", a bandeira de idioma, o botão "Cadastrar" (ou "VIP") e o menu.

## O que vou fazer

Reorganizar apenas a barra de cima na versão celular, sem mexer na versão de computador nem em nenhuma outra parte do site:

1. Garantir que a bandeira de idioma e o botão de menu tenham prioridade e nunca sejam espremidos para fora da tela — eles ficam sempre visíveis, encostados na direita.
2. Deixar o bloco do meio (nome do produto, selo de acesso, nível) encolher e cortar com "…" quando faltar espaço, em vez de empurrar os outros.
3. Compactar no celular os itens menos essenciais: o selo de status e o "NÍVEL" ficam menores; se ainda faltar espaço em telas bem estreitas, o selo de status sai da barra e a informação continua disponível dentro do menu.
4. Reduzir levemente os espaçamentos e o tamanho do botão "Cadastrar" no celular para caber com folga.

## Detalhes técnicos

- Arquivo principal: `src/components/roleta/RoletaHeader.tsx` (bloco `flex lg:hidden`). Aplicar `min-w-0` + `truncate` no bloco da marca, `shrink-0` nos controles de idioma/menu, reduzir `gap` e paddings no breakpoint mobile, e esconder o badge de status abaixo de ~360 px mantendo a informação no dropdown.
- Ajuste pontual em `src/components/roleta/RoletaLanguageSelector.tsx` e `RoletaRankDropdown` apenas se necessário para reduzir largura no mobile (sem alterar comportamento nem lista de idiomas).
- Nada de mudanças em rotas, i18n, licenças, preços, Cakto/Stripe, BacBo ou layout desktop.

## Validação

- Conferir no preview em 320, 360, 375 e 414 px que a bandeira de idioma e o menu aparecem e abrem corretamente.
- Confirmar que o desktop continua idêntico.
- Rodar typecheck e build.
