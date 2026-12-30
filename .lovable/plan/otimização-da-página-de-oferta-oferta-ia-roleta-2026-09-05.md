# Otimização da página de oferta (/oferta — IA Roleta)

Objetivo: reduzir atrito e confusão na decisão de compra, sem alterar preços, planos, checkout ou regras de negócio. Todas as mudanças ficam isoladas na página de oferta da Roleta e nos componentes que ela usa (com comportamento atual preservado para Mines e Aviator).

## 1. Um único caminho de ação no início
- O chat de vendas deixa de abrir sozinho ao carregar a página: passa a aparecer minimizado, com um aviso discreto ("posso tirar suas dúvidas") após ~20 segundos, e só abre quando a pessoa clicar.
- O botão "QUERO LUCRAR AGORA" fica como único ponto de decisão na primeira tela.
- A abertura automática atual vira uma opção desligada nesta página, mantendo o comportamento antigo em qualquer outro lugar que use o mesmo chat.

## 2. Comparação de planos mais clara
- Cada card ganha uma linha de "equivalente por mês":
  - Mensal: R$ 47,00/mês
  - Anual: cerca de R$ 8,08/mês no primeiro ano
  - Vitalício: cerca de R$ 12,25/mês no primeiro ano — e R$ 0 depois
- No card Vitalício, além do selo "Mais popular", entra um comparativo objetivo: "Aproximadamente 4x mais barato que pagar mês a mês no primeiro ano (R$ 147 contra R$ 564)".
- Uma faixa comparativa curta acima dos cards mostra os três custos no primeiro ano lado a lado.

## 3. FAQ com prévia
- Cada pergunta passa a mostrar a primeira linha da resposta sempre visível (em texto secundário, cortada em uma linha), com o restante abrindo ao clique. Continua sendo possível abrir e fechar normalmente.

## 4. Garantia sempre visível
- Logo abaixo de cada botão de compra (hero, os três cards de plano e o CTA final) aparece a mesma linha curta: "Garantia de 7 dias • Pix ou cartão • Acesso imediato".
- A linha vira um pequeno componente reutilizado, para manter texto idêntico em todos os pontos.

## 5. Contagem e vagas consistentes
- O tempo restante da oferta e o número de vagas passam a ser guardados no navegador, por sessão, para não reiniciarem a cada visita ou a cada troca de tela dentro do site.
- O contador de vagas nunca sobe, só cai gradualmente, e mantém o mesmo número nos dois lugares em que aparece na página.
- Comportamento atual permanece inalterado nas páginas do Mines e do Aviator.

## 6. Prova social honesta
- A seção "LUCRANDO AGORA" passa a se chamar "EXEMPLOS DE USO" com um aviso claro de que são exemplos ilustrativos de resultados possíveis, não garantia de ganho.
- Fica preparada para receber depoimentos reais assim que você enviar (nome, texto e, se houver, print).

## Detalhes técnicos
- `src/pages/RoletaLanding.tsx`: hierarquia do hero, faixa comparativa, linhas de equivalência mensal, selo de comparação no vitalício, linha de garantia sob cada CTA, título/aviso da prova social, chaves de persistência para contador e vagas.
- `src/components/roleta/RoletaSalesChat.tsx`: nova prop opcional `autoOpen` (padrão: comportamento atual) e teaser minimizado com atraso maior quando `autoOpen={false}`.
- `src/components/landing/CountdownTimer.tsx` e `VagasCounter.tsx`: nova prop opcional `storageKey`; quando presente, o estado persiste em `sessionStorage`. Sem a prop, comportamento idêntico ao atual (Landing/AviatorLanding intactos).
- `src/components/roleta/landing/RoletaSocialProof.tsx`: rótulo de exemplos ilustrativos e disclaimer.
- Novo componente pequeno `RoletaGuaranteeNote` para a linha de garantia repetida.
- FAQ: substituir o item de accordion por versão com prévia (primeira linha visível) mantendo o mesmo componente base.
- Sem alterações de rotas, checkout Cakto, preços ou backend.
