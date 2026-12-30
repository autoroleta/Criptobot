# Plano: Corrigir cliques travados na tela "Seu teste grátis acabou"

## Diagnóstico (confirmado no código)

**1. Botão "Sair" não sai:**
Em `src/pages/Roleta.tsx`, a tela de bloqueio (`RoletaTrialLock`) aparece sempre que `signalsRemaining === 0` e o usuário não tem licença. Ao clicar em "Sair", a função `logout()` abre o modal de login — mas esse modal usa camada z-50, enquanto a tela de bloqueio usa z-[100] e **continua renderizada** (a condição dela não muda após o logout). Resultado: o login abre escondido atrás da tela de bloqueio e parece que nada aconteceu.

**2. Clique nos planos / "Quero minha licença" não abre o checkout:**
O tutorial passo a passo (`RoletaTutorial`) abre automaticamente 800ms após carregar, sempre que o navegador ainda não viu o tutorial. Hoje ele só é desabilitado quando há modal de telefone/assinatura aberto — **não considera a tela de bloqueio**. O overlay do tutorial é um `fixed inset-0 z-[100]` em portal (renderizado depois, por cima do bloqueio) e captura todos os cliques da tela. Por isso os botões de plano não respondem.

## O que será alterado

### `src/pages/Roleta.tsx` (2 ajustes pontuais)
1. **Esconder a tela de bloqueio quando não houver usuário logado** — adicionar `user` na condição do `RoletaTrialLock`: só renderiza se houver usuário. Assim, ao clicar em "Sair", a tela de bloqueio some e o modal de login aparece normalmente.
2. **Desabilitar o tutorial enquanto a tela de bloqueio estiver visível** — incluir a condição do trial lock no `disabled` do `RoletaTutorial`, para o overlay do tutorial nunca cobrir a tela de bloqueio.

### `src/components/roleta/RoletaTutorial.tsx` (reforço)
3. Garantir que, se o tutorial já estiver aberto quando a tela de bloqueio aparecer, ele feche sozinho (efeito que fecha quando `disabled` vira true).

## Verificação
- Typecheck (`npx tsgo --noEmit`) + conferir log de build.
- Teste no navegador (Playwright): simular usuário com teste esgotado, clicar em "Sair" (deve mostrar login) e clicar num plano (deve abrir o checkout Cakto embutido).

## Fora de escopo
Nenhuma alteração em preços, textos comerciais, tabelas ou outras páginas.
