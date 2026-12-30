# Refazer o cabeçalho superior do /roleta

## Objetivo
Unir as duas barras atuais (logo solto em cima + barra de status/botões embaixo) em **uma única barra fixa no topo**, com hierarquia clara, paleta unificada e aparência de plataforma premium (estilo Bet365/Stake). Todas as funcionalidades e rotas existentes são mantidas — é apenas reorganização visual.

## Paleta unificada
- **Cor de destaque única para ações primárias: verde** (padrão fintech/apostas premium) — botão "Cadastrar" e CTA "Liberar acesso ilimitado".
- **Dourado** apenas para o selo VIP/premium (badges "somente VIP"), nunca como CTA.
- **Vermelho** apenas para alertas/estados críticos (teste encerrado), não como borda decorativa.
- Fundo escuro neutro + bordas neutras em tudo o resto.

## Mudanças

### 1. Header unificado (`RoletaHeader.tsx` reescrito, `RoletaStatusBar.tsx` removido da página)
Uma única barra fixa no topo (`sticky top-0`, fundo escuro com blur, borda inferior neutra):
- **Esquerda:** logo roleta + "IA ROLETA", compacto, alinhado ao centro vertical da barra.
- **Direita (grupo horizontal único, espaçamento consistente), nesta ordem de peso visual:**
  1. Badge discreto de análises grátis restantes: contorno fino neutro + ícone de raio, sem fundo saturado (ex.: "⚡ 3 grátis").
  2. "Como usar" → link/ghost button, sem borda.
  3. "Entrar" → botão secundário outline (apenas quando deslogado).
  4. "Cadastrar" → botão primário verde sólido (apenas quando deslogado).
  5. "Sair" → ghost (apenas quando logado).
  6. Selo VIP: pequeno, dourado, ao lado do Cadastrar quando em trial com sinais; some quando logado/licenciado.
- O estado "Acesso Liberado" vira um ponto verde discreto + texto pequeno no lugar do badge de análises (mesmo slot, mesmo tamanho).
- O estado "Teste grátis encerrado" vira badge de alerta discreto (vermelho, contorno fino) no mesmo slot.

### 2. Responsividade
- **Mobile:** sempre visíveis: logo + botão "Cadastrar" (verde) + badge de análises.
- "Como usar", "Entrar"/"Sair" colapsam em um menu dropdown (ícone ⋮ ou hambúrguer) com as mesmas ações.
- Nada cortado: a barra usa `min-w-0`, `truncate` no nome se necessário, e o grupo de ações nunca vaza da tela.

### 3. Cards abaixo do header (`RoletaWheel.tsx`)
- Padronizar bordas dos cards de mesa/seleção com **uma cor de borda neutra** (`border-roleta-red/20` → trocar por borda neutra `border-white/10`), mantendo cor apenas em:
  - estado selecionado (verde, discreto),
  - badges "somente VIP" (dourado),
  - alertas (vermelho).
- Título "Escolha sua Roleta" vira subtítulo de seção padronizado (`text-xs uppercase tracking-wider`, peso médio), sem competir com o header.

### 4. Integração (`Roleta.tsx`)
- Substituir `<RoletaHeader />` + `<RoletaStatusBar ... />` pelo novo header único, passando as mesmas props/callbacks (tutorial, assinatura, login, registro, logout). Nenhuma outra rota ou página é alterada.

## O que NÃO muda
- Nenhuma rota, modal, fluxo de compra Cakto, tutorial, overlay de análise ou lógica de licença.
- Outras páginas (Mines, Aviator, Admin) intocadas.

## Validação
- Typecheck + build.
- Verificação visual no preview em desktop e mobile (1344px e 390px): barra única sem cortes, botões alinhados, menu mobile funcionando, CTA "Jogar agora" e resto da página intactos.
