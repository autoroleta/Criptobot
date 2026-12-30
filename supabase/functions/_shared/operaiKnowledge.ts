// Fonte única de conhecimento do OperAI: o Tutorial (texto de cada etapa)
// e o Assistente OperAI (recuperação de trechos) leem daqui.
// Sem imports de runtime: usado pelo app (Vite) e pelas funções do servidor (Deno).

export type SupportActionId =
  | 'create_account' | 'open_connection' | 'open_strategies' | 'create_strategy'
  | 'open_management' | 'open_history' | 'open_tutorial' | 'open_operation' | 'talk_human';

export const SUPPORT_ACTION_LABELS: Record<SupportActionId, string> = {
  create_account: 'Criar minha conta',
  open_connection: 'Abrir Conexão',
  open_strategies: 'Abrir Estratégias',
  create_strategy: 'Criar estratégia',
  open_management: 'Abrir Gestão',
  open_history: 'Abrir Histórico',
  open_tutorial: 'Abrir Tutorial',
  open_operation: 'Ir para Operação',
  talk_human: 'Falar com atendente',
};

export const SUPPORT_ACTION_IDS = Object.keys(SUPPORT_ACTION_LABELS) as SupportActionId[];

export type KnowledgeSection = {
  id: string;
  order: number;
  title: string;
  description: string;
  keywords: string;
  content: string;
  actions: SupportActionId[];
};

export const OPERAI_KNOWLEDGE: KnowledgeSection[] = [
  { id: 'intro', order: 1, title: 'O que é o OperAI?', keywords: 'automação robô sistema operai o que é funciona',
    description: 'O OperAI analisa as mesas e executa estratégias seguindo as regras que você configura.',
    content: 'O OperAI acompanha as mesas de roleta automaticamente e executa as estratégias que o usuário configura (regras de entrada, proteção e gerenciamento). O usuário acompanha operações, banca e resultados em tempo real. Não é preciso ficar olhando a tela: o sistema executa a lógica configurada quando as condições são atendidas. O OperAI não garante ganhos.',
    actions: ['open_tutorial'] },
  { id: 'account', order: 2, title: 'Criar sua conta na casa', keywords: 'criar conta cadastro 1win link oficial email telefone novo antiga outra conta qual link registrar',
    description: 'Para utilizar o OperAI, a conta precisa ser criada pelo link disponibilizado dentro do sistema.',
    content: 'Para usar a integração do OperAI a conta da casa (1win) deve ser criada pelo link oficial disponibilizado dentro do OperAI, pelo botão "Criar minha conta". Use um e-mail novo e um telefone novo no cadastro. Contas antigas ou criadas por outro endereço podem não ser vinculadas corretamente; mesmo quem já tem conta pode precisar criar uma nova pelo link oficial. Não pesquise a casa no Google e não use outro endereço. Não feche o OperAI durante o cadastro. Cada conta da casa só pode ficar ligada a um acesso do OperAI.',
    actions: ['create_account', 'open_connection'] },
  { id: 'connect', order: 3, title: 'Conectar sua conta', keywords: 'conectar conexão login senha email não conecta erro saldo confirmar',
    description: 'Depois de criar sua conta pelo link oficial, volte ao OperAI e conecte utilizando o e-mail e a senha da conta criada.',
    content: 'Passos: 1) Abra "Conexão" (menu lateral). 2) Informe o e-mail da conta da casa (não o login do OperAI). 3) Informe a senha. 4) Toque em "Conectar conta". O sistema confirma o login e o saldo; o indicador verde mostra que está conectada. Se não conectar, verifique se a conta foi criada pelo link oficial e anote a mensagem exata exibida na tela. Senhas só devem ser digitadas na tela oficial de Conexão, nunca no suporte.',
    actions: ['open_connection', 'create_account'] },
  { id: 'modes', order: 4, title: 'Modos Demo e Real', keywords: 'demo real diferença banca simulada modo',
    description: 'O seletor Demo / Real fica no topo do painel. Cada modo tem banca e histórico próprios.',
    content: 'Demo: ambiente de demonstração com banca simulada, ideal para testar estratégias sem operações reais; o saldo Demo pode ser editado no card "Banca atual". Real: executa operações reais usando a conta conectada e a banca real, cujo saldo vem somente da casa. O seletor Demo/Real fica no topo. O Real exige a conta conectada em Conexão. Cada modo tem banca, histórico e gestão separados.',
    actions: ['open_operation', 'open_connection'] },
  { id: 'dashboard', order: 5, title: 'Visão geral do painel', keywords: 'painel home operação abas menu',
    description: 'Conheça o painel: as informações principais ficam reunidas na Operação.',
    content: 'A Operação mostra Banca (saldo do modo), Resultado da sessão, Operação atual (entrada, mesa e status), Estratégias prontas e Desempenho (gráfico). Menu: Operação, Estratégias, Histórico e Gestão; além de Conexão, Tutorial e Configuração guiada.',
    actions: ['open_operation'] },
  { id: 'strategy', order: 6, title: 'Criar uma estratégia', keywords: 'criar estratégia padrão entrada mesas manual selecionar mesa gestão individual',
    description: 'A criação acontece em 4 passos, na área Estratégias.',
    content: 'Em Estratégias, crie em 4 passos: 1) Padrão de leitura: o que precisa acontecer antes de entrar (repetição, ausência ou sequência). 2) Entrada: onde apostar (externas, números específicos ou os dois). 3) Gerenciamento: Global usa a Gestão geral; Individual tem ficha e gales próprios. 4) Mesas e revisão: escolha as mesas, confira o resumo e salve. Depois de salvar, ative a estratégia na lista para o sistema utilizá-la. A Configuração guiada também ajuda a montar.',
    actions: ['create_strategy', 'open_strategies'] },
  { id: 'chips', order: 7, title: 'Ficha, Gale e Ciclo', keywords: 'ficha gale ciclo recomeço recomeços exposição máxima multiplicador proteção zero',
    description: 'Três conceitos que definem os valores de cada entrada. Configure-os em Gestão.',
    content: 'Ficha: valor base da entrada. Gale (tentativas após perda): novas tentativas após uma perda, multiplicando a ficha; ex.: 2 gales com 2× → 1, 2, 4. O padrão é 0 gales. Ciclo/Recomeços: após perder todas as tentativas, reinicia com a ficha multiplicada pelo multiplicador do ciclo. Proteção no zero é opcional na gestão. Exposição máxima projetada: a Gestão calcula o pior cenário (ficha + gales + ciclos) e mostra a porcentagem da banca. Gales não garantem recuperação de perdas. Aposta Direta (opcional, na Gestão): depois da primeira entrada do padrão, o Bot continua apostando em todas as rodadas seguintes da mesma mesa até atingir a quantidade de rodadas, o número de wins ou o número de losses definidos (o que vier primeiro); depois volta a esperar o próximo padrão. Cada rodada é um ciclo completo: win em qualquer gale conta 1 win e o gale volta ao início; perder todos os gales conta 1 loss. Stop Win e Stop Loss continuam valendo. Entradas por horário (na Gestão, com uma estratégia selecionada): a estratégia faz uma entrada na próxima rodada no horário exato de Brasília (tolerância de 7 segundos), sem esperar o padrão; pode repetir todo dia ou ser usada uma vez; é cancelada se houver outra operação em andamento e ignorada durante uma Aposta Direta. Agendamentos (na Gestão): ligam ou desligam o robô inteiro ou uma estratégia em data e hora exata, uma vez; conflitos são avisados na criação e a escolha fica registrada. Stops, saldo insuficiente e desligamento manual têm prioridade.',
    actions: ['open_management'] },
  { id: 'stops', order: 8, title: 'Stop Win e Stop Loss', keywords: 'stop win loss limite meta perda parar sessão',
    description: 'Limites globais que encerram a sessão automaticamente. O saldo ao ligar o sistema vira a base.',
    content: 'Stop Win encerra a sessão ao atingir o ganho definido (base + limite). Stop Loss encerra ao atingir a perda definida (base − limite). A base é o saldo no momento em que o sistema é ligado. Use 0 para desativar um limite. Eles controlam o sistema inteiro, não uma estratégia. Configure em Gestão. Depois de um stop aparece "Iniciar nova sessão".',
    actions: ['open_management'] },
  { id: 'generator', order: 9, title: 'Gerador automático (IA)', keywords: 'gerador ia automático modelos estratégias automáticas',
    description: 'O gerador analisa os dados disponíveis e cria modelos de estratégia automaticamente.',
    content: 'Fica em Estratégias, no Gerador: escolha as mesas, defina o tipo de entrada (externas, números ou misturadas) e atualize a criação; o progresso aparece em cada mesa. Gerar modelos não inicia operações — é preciso ligar o sistema. Estratégias automáticas podem ser ativadas, pausadas ou excluídas, mas não editadas; usam a gestão global.',
    actions: ['open_strategies'] },
  { id: 'power', order: 10, title: 'Iniciar a operação', keywords: 'ligar desligar sistema sessão iniciar não liga',
    description: 'O botão principal fica na Operação. O sistema só começa quando você comandar.',
    content: 'Para ligar: 1) Escolha Demo ou Real. 2) Confirme a conexão da conta (necessária para Demo e Real). 3) Tenha pelo menos uma estratégia ativa. 4) Toque em "Ligar sistema" na Operação. "Desligar sistema" para novas entradas. Após Stop Win ou Stop Loss aparece "Iniciar nova sessão". O Real pode parar sozinho somente por Stop Win, Stop Loss ou saldo insuficiente.',
    actions: ['open_operation', 'open_connection'] },
  { id: 'follow', order: 11, title: 'Acompanhar operações', keywords: 'histórico operações feed resultado mesa onde vejo aguardando',
    description: 'Acompanhe cada entrada em tempo real. Os detalhes completos ficam no Histórico.',
    content: 'Cada entrada mostra operação atual, resultado (ganho, perda ou aguardando), estratégia, mesa e status. O resultado só é registrado quando a casa confirma. O Histórico reúne todas as operações com filtros, busca e gráfico da banca.',
    actions: ['open_history'] },
  { id: 'management', order: 12, title: 'Gestão e relatórios', keywords: 'gestão global individual relatório banca configuração ordem recomendada',
    description: 'Banca, ficha, exposição, limites e evolução da banca reunidos em três áreas.',
    content: 'Gestão: ficha, gales, ciclos, exposição, Stop Win e Stop Loss. A Gestão global vale para estratégias automáticas e para as manuais configuradas como "Global"; a Gestão individual fica dentro da estratégia manual. Demo e Real têm gestão separada. Ordem recomendada: comece no Demo, configure a Gestão global, crie uma estratégia ou use o Gerador, ative-a, ligue o sistema na Operação e acompanhe no Histórico.',
    actions: ['open_management', 'open_history'] },
];

export const knowledgeById = (id: string) => OPERAI_KNOWLEDGE.find((s) => s.id === id)!;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ');
const STOP = new Set('a o e de da do das dos um uma para por com como que qual quais meu minha eu no na nos nas em se pode posso sobre e ou isso esse essa mais ao os as voce ter tem quero onde'.split(' '));
export const tokens = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));

export type RetrievableDoc = { id: string; title: string; keywords: string; content: string; actions?: SupportActionId[] };

/** Recuperação simples por termos: título/keywords pesam mais que o conteúdo. */
export function retrieve(question: string, docs: RetrievableDoc[], limit = 3) {
  const q = tokens(question);
  return docs.map((d) => {
    const head = new Set(tokens(`${d.title} ${d.keywords}`));
    const body = new Set(tokens(d.content));
    let score = 0;
    for (const w of q) {
      if (head.has(w) || [...head].some((h) => h.length > 4 && (h.startsWith(w) || w.startsWith(h)))) score += 3;
      else if (body.has(w)) score += 1;
    }
    return { doc: d, score };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Detecta possível senha/credencial digitada no chat. */
export function redactSecrets(text: string): { text: string; redacted: boolean } {
  let redacted = false;
  const out = text.replace(/\b(senha|password|pass|pwd|token)\b\s*[:=é\-]?\s*(\S+)/gi, (_m, k) => { redacted = true; return `${k}: [removida por segurança]`; });
  return { text: out, redacted };
}
