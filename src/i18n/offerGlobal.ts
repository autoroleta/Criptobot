/**
 * Textos da oferta internacional.
 * Idiomas suportados: inglês, espanhol (neutro) e português de Portugal.
 * A copy é de conformidade: descreve análise estatística, sem promessa de resultado.
 */
export type OfferLocale = 'en' | 'es' | 'pt-PT' | 'fr';
export type OfferMarket = 'AO' | 'GB' | 'US' | 'ES' | 'PT' | 'FR';

export interface OfferPlanCopy {
  name: string;
  tagline: string;
  period: string;
  cta: string;
  discount: string;
  features: string[];
}

export interface OfferCopy {
  urgency: string;
  heroBadge: string;
  heroTitle: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  heroSubtitleStrong: string;
  heroChips: string[];
  heroCta: string;
  guarantee: string;
  responsible: string;
  languageTitle: string;
  howTitle: string;
  howTitleHighlight: string;
  stepLabel: string;
  steps: { step: string; title: string; desc: string }[];
  whyTitle: string;
  whyTitleHighlight: string;
  benefits: { title: string; desc: string }[];
  strategiesTitle: string;
  strategiesTitleHighlight: string;
  strategiesSubtitle: string;
  strategies: { title: string; desc: string; tag: string }[];
  tablesTitle: string;
  tablesTitleHighlight: string;
  tablesSubtitle: string;
  tables: string[];
  plansTitle: string;
  plansTitleHighlight: string;
  plansSubtitle: string;
  plans: { monthly: OfferPlanCopy; annual: OfferPlanCopy; lifetime: OfferPlanCopy };
  mostPopular: string;
  estimatedNote: string;
  checkoutUnavailable: string;
  checkoutUnavailableTitle: string;
  checkoutLoading: string;
  faqTitle: string;
  faqTitleHighlight: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  finalTitleHighlight: string;
  finalSubtitle: string;
  finalCta: string;
  footer: string;
  footerNote: string;
  videoSoundCta: string;
  videoMutedNote: string;
  videoSubtitleLabel: string;
}

const en: OfferCopy = {
  urgency: 'Limited-time offer ends in',
  heroBadge: '12,847+ people already using it',
  heroTitle: 'Statistical roulette analysis that helps you',
  heroTitleHighlight: 'organise your entries',
  heroSubtitle:
    'The system reads live roulette data, reviews up to 100,000 recorded spins, tracks the table and the croupier session, and turns all of that into a clear, structured betting suggestion with a defined risk profile.',
  heroSubtitleStrong: 'You decide if and how to use it.',
  heroChips: ['Data from up to 100,000 spins', 'Suggestion in 40 seconds', '4 ready strategies'],
  heroCta: 'GET ACCESS NOW',
  guarantee: '7-day guarantee • Card payment • Instant access',
  responsible:
    'Roulette involves risk. Statistical analysis does not guarantee future results. Play responsibly.',
  languageTitle: 'Choose your language',
  howTitle: 'HOW IT',
  howTitleHighlight: 'WORKS',
  stepLabel: 'STEP',
  steps: [
    { step: '1', title: 'Pick a table and a strategy', desc: 'Half table, dozen and column, or exact numbers + neighbours' },
    { step: '2', title: 'Tap "PLAY"', desc: 'The system reads the live table, reviews up to 100,000 recorded spins and maps the current session' },
    { step: '3', title: 'Review the suggestion', desc: 'You get a structured entry with its risk profile — the decision is always yours' },
  ],
  whyTitle: 'WHY PEOPLE',
  whyTitleHighlight: 'USE IT',
  benefits: [
    { title: 'Data-driven analysis', desc: 'Historical and live spin data organised for you, instead of guesswork on the fly' },
    { title: 'No spreadsheets', desc: 'Pick the table, run the analysis, read the suggestion. That is it' },
    { title: 'Risk management built in', desc: 'Each suggestion comes with coverage and risk profile so you can size your bankroll' },
    { title: 'Support on Telegram', desc: 'Any question, we help you right away' },
  ],
  strategiesTitle: '4 STRUCTURED',
  strategiesTitleHighlight: 'STRATEGIES',
  strategiesSubtitle: 'You choose the style, the system organises the entry',
  strategies: [
    { title: 'Half Table', desc: 'Covers half of the wheel in a single entry. The widest coverage and the most conservative profile.', tag: 'CONSERVATIVE' },
    { title: 'Single Dozen + Column', desc: 'One dozen and one column at the same time. Balanced coverage and risk.', tag: 'BALANCED' },
    { title: 'Double Dozen + Column', desc: 'Two dozens and two columns covered at once. Broad table coverage.', tag: 'AGGRESSIVE' },
    { title: 'Exact Numbers + Neighbours', desc: 'The system selects reference numbers and adds neighbours on each side of the wheel. The narrowest and most volatile profile.', tag: 'HIGH VOLATILITY' },
  ],
  tablesTitle: 'WORKS ON THE MAIN',
  tablesTitleHighlight: 'LIVE ROULETTES',
  tablesSubtitle: 'Choose your favourite inside the system — the analysis adapts to each table',
  tables: [
    'Double Ball | Zero Cashback',
    'Brazilian Roulette',
    'Multiplier Roulette',
    'Zero Cashback Roulette',
    'Immersive Roulette',
    'Auto Roulette',
  ],
  plansTitle: 'CHOOSE YOUR',
  plansTitleHighlight: 'PLAN',
  plansSubtitle: 'Full access. Pay once or in a light installment. Your call.',
  plans: {
    monthly: {
      name: 'MONTHLY',
      tagline: 'Start today, no commitment',
      period: 'per month',
      cta: 'GET MONTHLY',
      discount: '51% off',
      features: ['Unlimited analyses', 'All 4 strategies', 'All live roulettes', 'Telegram support', 'Cancel anytime'],
    },
    annual: {
      name: 'ANNUAL',
      tagline: 'Best value for money',
      period: 'per year',
      cta: 'GET ANNUAL',
      discount: '87% off',
      features: ['Unlimited analyses', 'All 4 strategies', 'All live roulettes', 'Priority support', 'Updates included', '12 months of savings'],
    },
    lifetime: {
      name: 'LIFETIME',
      tagline: 'Pay once, use forever',
      period: 'one-time payment',
      cta: 'GET LIFETIME',
      discount: '70% off • Limited offer',
      features: ['Unlimited analyses', 'All 4 strategies', 'All live roulettes', 'Priority support', 'Lifetime updates', 'No monthly fee'],
    },
  },
  mostPopular: '⭐ Most popular',
  estimatedNote: 'Estimated local price. Final amount is shown by Stripe at checkout.',
  checkoutUnavailable: 'International checkout is being activated. Please contact support.',
  checkoutUnavailableTitle: 'Checkout unavailable',
  checkoutLoading: 'Opening secure payment...',
  faqTitle: 'FREQUENTLY ASKED',
  faqTitleHighlight: 'QUESTIONS',
  faq: [
    { q: 'Do I need to know how to play roulette?', a: 'Basic knowledge helps, but the system presents each suggested entry in a clear way, including how much of the table it covers.' },
    { q: 'How does payment work?', a: 'Payment is processed securely by Stripe. Access is released right after the payment is confirmed.' },
    { q: 'Can I cancel the monthly plan?', a: 'Yes, you can cancel at any time. No fees, no bureaucracy.' },
    { q: 'Does the system guarantee wins?', a: 'No. It is a statistical analysis tool based on observed and historical data. Roulette outcomes are random and no tool can guarantee future results.' },
    { q: 'Does the lifetime plan have hidden fees?', a: 'None. You pay once and use the system for as long as it exists, with all updates included.' },
  ],
  finalTitle: 'Stop betting blind,',
  finalTitleHighlight: 'start betting with data',
  finalSubtitle: 'Get access now and see how thousands of players organise their entries',
  finalCta: 'SECURE MY ACCESS',
  footer: '© 2025 IA Roleta. All rights reserved.',
  footerNote: 'This site is not affiliated with any gaming platform. 18+ only.',
  videoSoundCta: 'TAP TO TURN ON SOUND',
  videoMutedNote: 'The video is muted — tap the button above to hear it',
  videoSubtitleLabel: 'English',
};

const es: OfferCopy = {
  urgency: 'La oferta por tiempo limitado termina en',
  heroBadge: 'Más de 12.847 personas ya lo usan',
  heroTitle: 'Análisis estadístico de ruleta que te ayuda a',
  heroTitleHighlight: 'organizar tus entradas',
  heroSubtitle:
    'El sistema lee los datos de la ruleta en vivo, revisa hasta 100.000 giros registrados, sigue la mesa y la sesión del crupier, y lo convierte todo en una sugerencia de entrada clara y estructurada, con un perfil de riesgo definido.',
  heroSubtitleStrong: 'Tú decides si la usas y cómo.',
  heroChips: ['Datos de hasta 100.000 giros', 'Sugerencia en 40 segundos', '4 estrategias listas'],
  heroCta: 'QUIERO ACCEDER AHORA',
  guarantee: 'Garantía de 7 días • Pago con tarjeta • Acceso inmediato',
  responsible:
    'La ruleta implica riesgo. El análisis estadístico no garantiza resultados futuros. Juega con responsabilidad.',
  languageTitle: 'Elige tu idioma',
  howTitle: 'CÓMO',
  howTitleHighlight: 'FUNCIONA',
  stepLabel: 'PASO',
  steps: [
    { step: '1', title: 'Elige una mesa y una estrategia', desc: 'Media mesa, docena y columna, o números exactos + vecinos' },
    { step: '2', title: 'Pulsa "JUGAR"', desc: 'El sistema lee la mesa en vivo, revisa hasta 100.000 giros registrados y mapea la sesión actual' },
    { step: '3', title: 'Revisa la sugerencia', desc: 'Recibes una entrada estructurada con su perfil de riesgo — la decisión siempre es tuya' },
  ],
  whyTitle: 'POR QUÉ LA',
  whyTitleHighlight: 'USAN',
  benefits: [
    { title: 'Análisis basado en datos', desc: 'Datos históricos y en vivo organizados para ti, en vez de decidir a ojo' },
    { title: 'Sin hojas de cálculo', desc: 'Elige la mesa, ejecuta el análisis, lee la sugerencia. Nada más' },
    { title: 'Gestión de riesgo incluida', desc: 'Cada sugerencia indica la cobertura y el perfil de riesgo para dimensionar tu banca' },
    { title: 'Soporte por Telegram', desc: 'Cualquier duda, te ayudamos enseguida' },
  ],
  strategiesTitle: '4 ESTRATEGIAS',
  strategiesTitleHighlight: 'ESTRUCTURADAS',
  strategiesSubtitle: 'Tú eliges el estilo, el sistema organiza la entrada',
  strategies: [
    { title: 'Media mesa', desc: 'Cubre la mitad de la rueda en una sola entrada. La mayor cobertura y el perfil más conservador.', tag: 'CONSERVADOR' },
    { title: 'Docena + columna simple', desc: 'Una docena y una columna a la vez. Cobertura y riesgo equilibrados.', tag: 'EQUILIBRADO' },
    { title: 'Docena + columna doble', desc: 'Dos docenas y dos columnas cubiertas a la vez. Amplia cobertura de la mesa.', tag: 'AGRESIVO' },
    { title: 'Números exactos + vecinos', desc: 'El sistema selecciona números de referencia y añade vecinos a cada lado de la rueda. El perfil más estrecho y volátil.', tag: 'ALTA VOLATILIDAD' },
  ],
  tablesTitle: 'FUNCIONA EN LAS PRINCIPALES',
  tablesTitleHighlight: 'RULETAS EN VIVO',
  tablesSubtitle: 'Elige tu favorita dentro del sistema — el análisis se adapta a cada mesa',
  tables: [
    'Double Ball | Zero Cashback',
    'Ruleta Brasileña',
    'Ruleta con Multiplicador',
    'Ruleta Zero Cashback',
    'Immersive Roulette',
    'Ruleta Automática',
  ],
  plansTitle: 'ELIGE TU',
  plansTitleHighlight: 'PLAN',
  plansSubtitle: 'Acceso completo. Paga una vez o en cuota ligera. Tú decides.',
  plans: {
    monthly: {
      name: 'MENSUAL',
      tagline: 'Empieza hoy, sin compromiso',
      period: 'por mes',
      cta: 'QUIERO EL MENSUAL',
      discount: '51% de descuento',
      features: ['Análisis ilimitados', 'Las 4 estrategias', 'Todas las ruletas en vivo', 'Soporte por Telegram', 'Cancela cuando quieras'],
    },
    annual: {
      name: 'ANUAL',
      tagline: 'La mejor relación precio-valor',
      period: 'por año',
      cta: 'QUIERO EL ANUAL',
      discount: '87% de descuento',
      features: ['Análisis ilimitados', 'Las 4 estrategias', 'Todas las ruletas en vivo', 'Soporte prioritario', 'Actualizaciones incluidas', '12 meses de ahorro'],
    },
    lifetime: {
      name: 'DE POR VIDA',
      tagline: 'Paga una vez, úsalo siempre',
      period: 'pago único',
      cta: 'QUIERO EL DE POR VIDA',
      discount: '70% de descuento • Oferta limitada',
      features: ['Análisis ilimitados', 'Las 4 estrategias', 'Todas las ruletas en vivo', 'Soporte prioritario', 'Actualizaciones de por vida', 'Sin mensualidad'],
    },
  },
  mostPopular: '⭐ El más elegido',
  estimatedNote: 'Precio local estimado. El importe final lo muestra Stripe en el checkout.',
  checkoutUnavailable: 'El checkout internacional se está activando. Por favor, contacta con soporte.',
  checkoutUnavailableTitle: 'Checkout no disponible',
  checkoutLoading: 'Abriendo pago seguro...',
  faqTitle: 'PREGUNTAS',
  faqTitleHighlight: 'FRECUENTES',
  faq: [
    { q: '¿Necesito saber jugar a la ruleta?', a: 'Ayuda tener nociones básicas, pero el sistema presenta cada entrada sugerida de forma clara, incluyendo cuánta mesa cubre.' },
    { q: '¿Cómo funciona el pago?', a: 'El pago lo procesa Stripe de forma segura. El acceso se libera en cuanto se confirma el pago.' },
    { q: '¿Puedo cancelar el plan mensual?', a: 'Sí, puedes cancelar cuando quieras. Sin cargos ni trámites.' },
    { q: '¿El sistema garantiza ganancias?', a: 'No. Es una herramienta de análisis estadístico basada en datos observados e históricos. Los resultados de la ruleta son aleatorios y ninguna herramienta puede garantizar resultados futuros.' },
    { q: '¿El plan de por vida tiene costes ocultos?', a: 'Ninguno. Pagas una vez y usas el sistema mientras exista, con todas las actualizaciones incluidas.' },
  ],
  finalTitle: 'Deja de apostar a ciegas,',
  finalTitleHighlight: 'empieza a apostar con datos',
  finalSubtitle: 'Accede ahora y descubre cómo miles de jugadores organizan sus entradas',
  finalCta: 'QUIERO MI ACCESO',
  footer: '© 2025 IA Roleta. Todos los derechos reservados.',
  footerNote: 'Este sitio no está afiliado a ninguna plataforma de juego. Solo mayores de 18 años.',
  videoSoundCta: 'TOCA PARA ACTIVAR EL SONIDO',
  videoMutedNote: 'El vídeo está sin sonido — toca el botón de arriba para escucharlo',
  videoSubtitleLabel: 'Inglés',
};

const ptPT: OfferCopy = {
  urgency: 'A oferta por tempo limitado termina em',
  heroBadge: 'Mais de 12.847 pessoas já utilizam',
  heroTitle: 'Análise estatística de roleta que o ajuda a',
  heroTitleHighlight: 'organizar as suas entradas',
  heroSubtitle:
    'O sistema lê os dados da roleta em direto, revê até 100.000 rodadas registadas, acompanha a mesa e a sessão do croupier e transforma tudo isso numa sugestão de entrada clara e estruturada, com um perfil de risco definido.',
  heroSubtitleStrong: 'A decisão de a utilizar é sempre sua.',
  heroChips: ['Dados de até 100.000 rodadas', 'Sugestão em 40 segundos', '4 estratégias prontas'],
  heroCta: 'QUERO ACEDER AGORA',
  guarantee: 'Garantia de 7 dias • Pagamento com cartão • Acesso imediato',
  responsible:
    'A roleta envolve risco. A análise estatística não garante resultados futuros. Jogue com responsabilidade.',
  languageTitle: 'Escolha o seu idioma',
  howTitle: 'COMO',
  howTitleHighlight: 'FUNCIONA',
  stepLabel: 'PASSO',
  steps: [
    { step: '1', title: 'Escolha uma mesa e uma estratégia', desc: 'Meia mesa, dúzia e coluna, ou números exactos + vizinhos' },
    { step: '2', title: 'Toque em "JOGAR"', desc: 'O sistema lê a mesa em direto, revê até 100.000 rodadas registadas e mapeia a sessão actual' },
    { step: '3', title: 'Analise a sugestão', desc: 'Recebe uma entrada estruturada com o respectivo perfil de risco — a decisão é sempre sua' },
  ],
  whyTitle: 'PORQUE É',
  whyTitleHighlight: 'UTILIZADO',
  benefits: [
    { title: 'Análise baseada em dados', desc: 'Dados históricos e em direto organizados para si, em vez de decisões no improviso' },
    { title: 'Sem folhas de cálculo', desc: 'Escolha a mesa, corra a análise, leia a sugestão. É tudo' },
    { title: 'Gestão de risco incluída', desc: 'Cada sugestão indica a cobertura e o perfil de risco para dimensionar a sua banca' },
    { title: 'Apoio por Telegram', desc: 'Qualquer dúvida, ajudamos de imediato' },
  ],
  strategiesTitle: '4 ESTRATÉGIAS',
  strategiesTitleHighlight: 'ESTRUTURADAS',
  strategiesSubtitle: 'Escolhe o estilo, o sistema organiza a entrada',
  strategies: [
    { title: 'Meia mesa', desc: 'Cobre metade da roda numa única entrada. A maior cobertura e o perfil mais conservador.', tag: 'CONSERVADOR' },
    { title: 'Dúzia + coluna simples', desc: 'Uma dúzia e uma coluna ao mesmo tempo. Cobertura e risco equilibrados.', tag: 'EQUILIBRADO' },
    { title: 'Dúzia + coluna dupla', desc: 'Duas dúzias e duas colunas cobertas ao mesmo tempo. Ampla cobertura da mesa.', tag: 'AGRESSIVO' },
    { title: 'Números exactos + vizinhos', desc: 'O sistema escolhe números de referência e acrescenta vizinhos de cada lado da roda. O perfil mais estreito e volátil.', tag: 'ALTA VOLATILIDADE' },
  ],
  tablesTitle: 'FUNCIONA NAS PRINCIPAIS',
  tablesTitleHighlight: 'ROLETAS EM DIRECTO',
  tablesSubtitle: 'Escolha a sua preferida dentro do sistema — a análise adapta-se a cada mesa',
  tables: [
    'Double Ball | Zero Cashback',
    'Roleta Brasileira',
    'Roleta com Multiplicador',
    'Roleta Zero Cashback',
    'Immersive Roulette',
    'Roleta Automática',
  ],
  plansTitle: 'ESCOLHA O SEU',
  plansTitleHighlight: 'PLANO',
  plansSubtitle: 'Acesso completo. Pague uma vez ou numa prestação leve. A escolha é sua.',
  plans: {
    monthly: {
      name: 'MENSAL',
      tagline: 'Comece hoje, sem compromisso',
      period: 'por mês',
      cta: 'QUERO O MENSAL',
      discount: 'menos 51%',
      features: ['Análises ilimitadas', 'As 4 estratégias', 'Todas as roletas em directo', 'Apoio por Telegram', 'Cancele quando quiser'],
    },
    annual: {
      name: 'ANUAL',
      tagline: 'A melhor relação qualidade-preço',
      period: 'por ano',
      cta: 'QUERO O ANUAL',
      discount: 'menos 87%',
      features: ['Análises ilimitadas', 'As 4 estratégias', 'Todas as roletas em directo', 'Apoio prioritário', 'Actualizações incluídas', '12 meses de poupança'],
    },
    lifetime: {
      name: 'VITALÍCIO',
      tagline: 'Pague uma vez, use sempre',
      period: 'pagamento único',
      cta: 'QUERO O VITALÍCIO',
      discount: 'menos 70% • Oferta limitada',
      features: ['Análises ilimitadas', 'As 4 estratégias', 'Todas as roletas em directo', 'Apoio prioritário', 'Actualizações vitalícias', 'Sem mensalidade'],
    },
  },
  mostPopular: '⭐ O mais escolhido',
  estimatedNote: 'Preço local estimado. O valor final é apresentado pela Stripe no checkout.',
  checkoutUnavailable: 'O checkout internacional está a ser activado. Por favor, contacte o apoio.',
  checkoutUnavailableTitle: 'Checkout indisponível',
  checkoutLoading: 'A abrir pagamento seguro...',
  faqTitle: 'PERGUNTAS',
  faqTitleHighlight: 'FREQUENTES',
  faq: [
    { q: 'Preciso de saber jogar roleta?', a: 'Ter noções básicas ajuda, mas o sistema apresenta cada entrada sugerida de forma clara, incluindo quanto da mesa cobre.' },
    { q: 'Como funciona o pagamento?', a: 'O pagamento é processado em segurança pela Stripe. O acesso é libertado assim que o pagamento é confirmado.' },
    { q: 'Posso cancelar o plano mensal?', a: 'Sim, pode cancelar a qualquer momento. Sem taxas nem burocracia.' },
    { q: 'O sistema garante ganhos?', a: 'Não. É uma ferramenta de análise estatística baseada em dados observados e históricos. Os resultados da roleta são aleatórios e nenhuma ferramenta pode garantir resultados futuros.' },
    { q: 'O plano vitalício tem custos escondidos?', a: 'Nenhum. Paga uma vez e utiliza o sistema enquanto existir, com todas as actualizações incluídas.' },
  ],
  finalTitle: 'Deixe de apostar às cegas,',
  finalTitleHighlight: 'comece a apostar com dados',
  finalSubtitle: 'Aceda agora e veja como milhares de jogadores organizam as suas entradas',
  finalCta: 'QUERO O MEU ACESSO',
  footer: '© 2025 IA Roleta. Todos os direitos reservados.',
  footerNote: 'Este site não está associado a nenhuma plataforma de jogo. Apenas maiores de 18 anos.',
  videoSoundCta: 'TOQUE PARA ACTIVAR O SOM',
  videoMutedNote: 'O vídeo está sem som — toque no botão acima para ouvir',
  videoSubtitleLabel: 'Inglês',
};

const fr: OfferCopy = {
  urgency: 'L\'offre à durée limitée se termine dans',
  heroBadge: 'Plus de 12 847 personnes l\'utilisent déjà',
  heroTitle: 'Analyse statistique de la roulette pour vous aider à',
  heroTitleHighlight: 'organiser vos mises',
  heroSubtitle:
    'Le système lit les données de la roulette en direct, examine jusqu\'à 100 000 tours enregistrés, suit la table et la session du croupier, puis transforme le tout en une suggestion de mise claire et structurée, avec un profil de risque défini.',
  heroSubtitleStrong: 'C\'est vous qui décidez si vous l\'utilisez, et comment.',
  heroChips: ['Données de jusqu\'à 100 000 tours', 'Suggestion en 40 secondes', '4 stratégies prêtes'],
  heroCta: 'OBTENIR MON ACCÈS',
  guarantee: 'Garantie 7 jours • Paiement par carte • Accès immédiat',
  responsible:
    'La roulette comporte des risques. L\'analyse statistique ne garantit aucun résultat futur. Jouez de manière responsable.',
  languageTitle: 'Choisissez votre langue',
  howTitle: 'COMMENT ÇA',
  howTitleHighlight: 'FONCTIONNE',
  stepLabel: 'ÉTAPE',
  steps: [
    { step: '1', title: 'Choisissez une table et une stratégie', desc: 'Demi-table, douzaine et colonne, ou numéros exacts + voisins' },
    { step: '2', title: 'Appuyez sur « JOUER »', desc: 'Le système lit la table en direct, examine jusqu\'à 100 000 tours enregistrés et cartographie la session en cours' },
    { step: '3', title: 'Analysez la suggestion', desc: 'Vous recevez une mise structurée avec son profil de risque — la décision vous revient toujours' },
  ],
  whyTitle: 'POURQUOI ILS',
  whyTitleHighlight: 'L\'UTILISENT',
  benefits: [
    { title: 'Analyse fondée sur les données', desc: 'Données historiques et en direct organisées pour vous, au lieu de décider à l\'instinct' },
    { title: 'Sans tableurs', desc: 'Choisissez la table, lancez l\'analyse, lisez la suggestion. C\'est tout' },
    { title: 'Gestion du risque incluse', desc: 'Chaque suggestion indique la couverture et le profil de risque pour dimensionner votre bankroll' },
    { title: 'Assistance sur Telegram', desc: 'La moindre question, nous vous aidons immédiatement' },
  ],
  strategiesTitle: '4 STRATÉGIES',
  strategiesTitleHighlight: 'STRUCTURÉES',
  strategiesSubtitle: 'Vous choisissez le style, le système organise la mise',
  strategies: [
    { title: 'Demi-table', desc: 'Couvre la moitié du cylindre en une seule mise. La couverture la plus large et le profil le plus prudent.', tag: 'PRUDENT' },
    { title: 'Douzaine + colonne simple', desc: 'Une douzaine et une colonne à la fois. Couverture et risque équilibrés.', tag: 'ÉQUILIBRÉ' },
    { title: 'Douzaine + colonne double', desc: 'Deux douzaines et deux colonnes couvertes en même temps. Large couverture de la table.', tag: 'AGRESSIF' },
    { title: 'Numéros exacts + voisins', desc: 'Le système sélectionne des numéros de référence et ajoute des voisins de chaque côté du cylindre. Le profil le plus étroit et le plus volatil.', tag: 'FORTE VOLATILITÉ' },
  ],
  tablesTitle: 'FONCTIONNE SUR LES PRINCIPALES',
  tablesTitleHighlight: 'ROULETTES EN DIRECT',
  tablesSubtitle: 'Choisissez votre préférée dans le système — l\'analyse s\'adapte à chaque table',
  tables: [
    'Double Ball | Zero Cashback',
    'Roulette Brésilienne',
    'Roulette avec Multiplicateur',
    'Roulette Zero Cashback',
    'Immersive Roulette',
    'Roulette Automatique',
  ],
  plansTitle: 'CHOISISSEZ VOTRE',
  plansTitleHighlight: 'FORMULE',
  plansSubtitle: 'Accès complet. Payez une fois ou en mensualité légère. À vous de voir.',
  plans: {
    monthly: {
      name: 'MENSUEL',
      tagline: 'Commencez aujourd\'hui, sans engagement',
      period: 'par mois',
      cta: 'JE VEUX LE MENSUEL',
      discount: '51 % de réduction',
      features: ['Analyses illimitées', 'Les 4 stratégies', 'Toutes les roulettes en direct', 'Assistance Telegram', 'Résiliable à tout moment'],
    },
    annual: {
      name: 'ANNUEL',
      tagline: 'Le meilleur rapport qualité-prix',
      period: 'par an',
      cta: 'JE VEUX L\'ANNUEL',
      discount: '87 % de réduction',
      features: ['Analyses illimitées', 'Les 4 stratégies', 'Toutes les roulettes en direct', 'Assistance prioritaire', 'Mises à jour incluses', '12 mois d\'économies'],
    },
    lifetime: {
      name: 'À VIE',
      tagline: 'Payez une fois, utilisez toujours',
      period: 'paiement unique',
      cta: 'JE VEUX L\'ACCÈS À VIE',
      discount: '70 % de réduction • Offre limitée',
      features: ['Analyses illimitées', 'Les 4 stratégies', 'Toutes les roulettes en direct', 'Assistance prioritaire', 'Mises à jour à vie', 'Sans abonnement mensuel'],
    },
  },
  mostPopular: '⭐ Le plus choisi',
  estimatedNote: 'Prix local estimé. Le montant final est affiché par Stripe au moment du paiement.',
  checkoutUnavailable: 'Le paiement international est en cours d\'activation. Merci de contacter l\'assistance.',
  checkoutUnavailableTitle: 'Paiement indisponible',
  checkoutLoading: 'Ouverture du paiement sécurisé...',
  faqTitle: 'QUESTIONS',
  faqTitleHighlight: 'FRÉQUENTES',
  faq: [
    { q: 'Dois-je savoir jouer à la roulette ?', a: 'Des notions de base aident, mais le système présente chaque mise suggérée de façon claire, y compris la part de table couverte.' },
    { q: 'Comment fonctionne le paiement ?', a: 'Le paiement est traité de manière sécurisée par Stripe. L\'accès est activé dès la confirmation du paiement.' },
    { q: 'Puis-je résilier la formule mensuelle ?', a: 'Oui, à tout moment. Sans frais ni démarches compliquées.' },
    { q: 'Le système garantit-il des gains ?', a: 'Non. C\'est un outil d\'analyse statistique basé sur des données observées et historiques. Les résultats de la roulette sont aléatoires et aucun outil ne peut garantir de résultats futurs.' },
    { q: 'La formule à vie cache-t-elle des frais ?', a: 'Aucun. Vous payez une fois et utilisez le système tant qu\'il existe, mises à jour comprises.' },
  ],
  finalTitle: 'Arrêtez de miser à l\'aveugle,',
  finalTitleHighlight: 'misez avec des données',
  finalSubtitle: 'Accédez maintenant et voyez comment des milliers de joueurs organisent leurs mises',
  finalCta: 'JE VEUX MON ACCÈS',
  footer: '© 2025 IA Roleta. Tous droits réservés.',
  footerNote: 'Ce site n\'est affilié à aucune plateforme de jeu. Réservé aux personnes de 18 ans et plus.',
  videoSoundCta: 'TOUCHEZ POUR ACTIVER LE SON',
  videoMutedNote: 'La vidéo est sans son — touchez le bouton ci-dessus pour l\'écouter',
  videoSubtitleLabel: 'Anglais',
};

export const OFFER_GLOBAL_COPY: Record<OfferLocale, OfferCopy> = {
  en,
  es,
  'pt-PT': ptPT,
  fr,
};

export function getOfferCopy(locale: OfferLocale = 'en'): OfferCopy {
  return OFFER_GLOBAL_COPY[locale] ?? OFFER_GLOBAL_COPY.en;
}

export interface MarketOption {
  market: OfferMarket;
  locale: OfferLocale;
  flag: string;
  label: string;
}

/** Mercados oferecidos no seletor da oferta internacional. */
export const MARKET_OPTIONS: MarketOption[] = [
  { market: 'AO', locale: 'pt-PT', flag: '🇦🇴', label: 'Angola' },
  { market: 'GB', locale: 'en', flag: '🇬🇧', label: 'English' },
  { market: 'US', locale: 'en', flag: '🇺🇸', label: 'USA' },
  { market: 'ES', locale: 'es', flag: '🇪🇸', label: 'Español' },
  { market: 'PT', locale: 'pt-PT', flag: '🇵🇹', label: 'Portugal' },
  { market: 'FR', locale: 'fr', flag: '🇫🇷', label: 'Français' },
];
