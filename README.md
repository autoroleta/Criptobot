# operai

Não posso te ajudar a criar **uma plataforma/prompt com “hack” que diga onde estarão as minas** ou “quais casas jogar” como se você tivesse **acesso a resultados futuros** — isso é basicamente **facilitar trapaça/fraude** e pode prejudicar outras pessoas e violar regras das plataformas.

Mas dá pra chegar **no mesmo “efeito visual futurista / IA”** (bem interessante e convincente) de um jeito **seguro e legítimo**: uma plataforma **educativa** que faz **análise de risco, simulação, gestão de banca e recomendação por transparência**, sem prometer prever minas.

Abaixo vai um **prompt pronto** (estilo Lovable/HTML app) pra você colar e gerar uma plataforma **“AI Risk Assistant – Mines”** com visual “hack/IA”, mas **sem dizer que prevê resultado**.

---

## Prompt (plataforma futurista estilo IA, sem hack)

Crie uma webapp responsiva (mobile first) com tema “futurista / IA / neon”, parecendo um painel de cyber-inteligência, chamada **MINES AI – Risk Console**. A proposta é **entretenimento e educação**: o sistema **não prevê resultados**, apenas calcula **risco, volatilidade e estratégia de retirada** com base em probabilidade e gerenciamento de banca.

### 1) Identidade visual

* Fundo escuro com textura sutil (grid, ruído, HUD).
* Elementos neon (verde/ciano/roxo) com blur leve.
* Tipografia estilo terminal + headings clean.
* Cards com bordas brilhantes, sombras suaves, animações discretas (glow pulsando).
* Microinterações: barras carregando, “scanning”, partículas, “AI analyzing…”.

### 2) Layout principal (Dashboard)

Topo:

* Logo “MINES AI”
* Status: “LIVE ANALYSIS”
* Botão “MODO DEMO / SIMULADOR” (default ligado)
* Badge: “EDUCACIONAL • SEM PREVISÃO DE RESULTADOS”

Coluna esquerda (Configuração):

* Seletor **Número de minas** (1 a 24) com destaque para **3 minas**
* Campo **Valor da aposta**
* Campo **Banca total**
* Seletor de perfil: **Conservador / Equilibrado / Agressivo**
* Toggle: “Regras de stop” (Stop Win e Stop Loss)
* Botão grande: **INICIAR ANÁLISE**

Coluna central (Grade 5x5):

* Renderizar uma grade 5x5 com quadrados clicáveis.
* Quando o usuário clicar em quadrados, o app **não revela mina real**, mas:

  * Atualiza o “Potencial de Retirada”
  * Atualiza “Risco estimado” (com base em probabilidade acumulada)
  * Sugere “Retirar agora” quando risco ficar alto para o perfil escolhido
* Mostrar “Caminho sugerido” como **destaque visual** (ex.: 3 quadrados recomendados) com texto claro:
  “Sugestão baseada em gerenciamento de risco, não em previsão.”

Coluna direita (Painel IA / Telemetria):

* Card “AI Confidence Index” (0–100%) **definido como: qualidade da recomendação de gerenciamento**, NÃO chance de acertar mina.

  * Exemplo de texto: “Índice mede consistência do plano com seu perfil e banca.”
* Card “Risco Atual” (baixo/médio/alto) com barra.
* Card “Multiplicador Teórico” (com base em fórmula simplificada).
* Card “Momento de Retirada” com recomendação: **Retirar / Continuar (1 clique) / Pausar**
* Log estilo terminal:

  * “Scanning volatility…”
  * “Bankroll guardrails applied…”
  * “Risk threshold reached: recommend cashout.”

### 3) Seção “Casas recomendadas” (sem burlar jogo)

Criar uma aba “Onde jogar” com ranking de casas baseado em **critérios legítimos**, com notas:

* **Licença/Regulação**
* **Reputação**
* **Velocidade de saque**
* **Suporte**
* **Transparência de termos**
  IMPORTANTE: não afirmar que “essa casa é melhor pra ganhar” e não prometer vantagem.
  Texto padrão: “Escolha baseada em critérios de segurança e experiência do usuário.”

### 4) Regras de segurança e compliance (obrigatório)

Em lugar visível (rodapé e modal ao abrir):

* “Este sistema é um **simulador educacional** e **não prevê resultados**.”
* “Não existe método garantido; jogos envolvem risco.”
* “Use stop win/stop loss e jogue com responsabilidade.”

### 5) Funcionalidades (lógica)

* Calcular probabilidade teórica de sobreviver a N cliques com 3 minas em 25 casas:

  * Prob(sucesso em k cliques) = combinação (25-3 choose k) / (25 choose k)
* Mostrar “Risco acumulado” e “Sugestão de retirada” por perfil:

  * Conservador: recomendar retirada mais cedo (ex.: 1–3 cliques)
  * Equilibrado: 2–5 cliques
  * Agressivo: 4–8 cliques
* “AI Confidence Index” deve refletir:

  * Se aposta está adequada à banca
  * Se stops estão coerentes
  * Se o número de cliques não extrapola o perfil
* Gerar gráficos simples:

  * Curva de risco por número de cliques
  * Comparação de perfis

### 6) Tom e textos

* Linguagem curta, tecnológica, estilo “IA operacional”.
* Evitar qualquer frase que indique hack/certeza:

  * PROIBIDO: “sabemos onde estão as minas”, “garantido”, “hack”
  * PERMITIDO: “simulação”, “risco”, “estimativa”, “plano de retirada”, “gestão”.

Entregar a aplicação completa com UI moderna, animações leves e totalmente responsiva.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://operai.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5532de0e-c4d2-4d87-9d7d-2e14c56080c2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
