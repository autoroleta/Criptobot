import type { ReactNode } from 'react';
import { Activity, BarChart3, BookOpen, BrainCircuit, Cpu, ExternalLink, FlaskConical, Gauge, History, Landmark, LayoutDashboard, Link2, ListChecks, Power, Settings2, ShieldCheck, Target, TrendingUp, UserPlus, Wallet, Layers, Repeat, Coins } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { openPopup } from '../OneWinLoginModal';
import { knowledgeById } from '../../../../supabase/functions/_shared/operaiKnowledge';
import { TutorialCallout, TutorialChecks, TutorialFlow, TutorialStepCard, TutorialSteps } from './TutorialParts';

export type TutorialActions = {
  openConnection?: () => void;
  createStrategy?: () => void;
  openHistory?: () => void;
  openOperation?: () => void;
};

export type TutorialStepDef = { id: string; icon: LucideIcon; title: string; description: string; keywords: string; render: (a: TutorialActions) => ReactNode };

const grid3 = 'grid gap-3 sm:grid-cols-3';
const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>{children}</section>;

const RAW_STEPS: TutorialStepDef[] = [
  { id: 'intro', icon: BookOpen, title: 'O que é o OperAI?', keywords: 'automação robô sistema',
    description: 'O OperAI analisa as mesas e executa estratégias seguindo as regras que você configura.',
    render: () => <>
      <div className={grid3}>
        <TutorialStepCard icon={Cpu} title="Automação">O sistema acompanha as mesas automaticamente.</TutorialStepCard>
        <TutorialStepCard icon={Target} title="Estratégias">Você define as regras de entrada, proteção e gerenciamento.</TutorialStepCard>
        <TutorialStepCard icon={Gauge} title="Controle">Você acompanha operações, banca e resultados em tempo real.</TutorialStepCard>
      </div>
      <TutorialCallout title="Você não precisa ficar olhando a tela o tempo todo.">O OperAI monitora as mesas e executa a lógica configurada quando as condições são atendidas.</TutorialCallout>
    </> },
  { id: 'account', icon: UserPlus, title: 'Criar sua conta na casa', keywords: 'cadastro 1win link email telefone',
    description: 'Para utilizar o OperAI, a conta precisa ser criada pelo link disponibilizado dentro do sistema.',
    render: () => <>
      <div className="rounded-xl bg-card/70 p-5 sm:p-6">
        <h4 className="text-base font-semibold">Use o link oficial do OperAI</h4>
        <div className="mt-4"><TutorialChecks items={['Use um e-mail novo', 'Use um telefone novo', 'Faça o cadastro pelo botão abaixo']} /></div>
        <Button type="button" className="mt-5 h-11 w-full font-semibold sm:w-auto sm:px-6" onClick={openPopup}>Criar minha conta<ExternalLink /></Button>
      </div>
      <TutorialCallout tone="warning">Não pesquise a casa no Google. Contas criadas por outro endereço podem não ser vinculadas ao OperAI.</TutorialCallout>
      <TutorialCallout title="Já tem conta na casa?">Mesmo assim, para usar a integração do OperAI pode ser necessário criar uma nova conta pelo link oficial. Não feche o OperAI durante o cadastro.</TutorialCallout>
    </> },
  { id: 'connect', icon: Link2, title: 'Conectar sua conta', keywords: 'conexão login senha email',
    description: 'Depois de criar sua conta pelo link oficial, volte ao OperAI e conecte utilizando o e-mail e a senha da conta criada.',
    render: (a) => <>
      <TutorialSteps items={[['Abra "Conexão"', 'Fica no menu lateral.'], ['Informe o e-mail', 'Use o e-mail da conta da casa, não o login do OperAI.'], ['Informe a senha'], ['Clique em "Conectar conta"', 'O sistema confirma o login e o saldo. O indicador verde mostra que está conectada.']]} />
      {a.openConnection && <Button type="button" onClick={a.openConnection}><Link2 />Abrir Conexão</Button>}
    </> },
  { id: 'modes', icon: Layers, title: 'Modos Demo e Real', keywords: 'demo real banca simulada',
    description: 'O seletor Demo / Real fica no topo do painel. Cada modo tem banca e histórico próprios.',
    render: () => <>
      <div className="grid gap-3 sm:grid-cols-2">
        <TutorialStepCard icon={FlaskConical} title="Demo"><p>Use para testar estratégias sem operações reais.</p><ul className="mt-3 space-y-1.5">{['Ambiente de demonstração', 'Banca simulada', 'Ideal para testes'].map((t) => <li key={t}>· {t}</li>)}</ul></TutorialStepCard>
        <TutorialStepCard icon={Landmark} title="Real"><p>Use para executar operações com a conta conectada.</p><ul className="mt-3 space-y-1.5">{['Operações reais', 'Usa a conta conectada', 'Utiliza a banca real'].map((t) => <li key={t}>· {t}</li>)}</ul></TutorialStepCard>
      </div>
      <TutorialCallout title="Dica">Você pode testar suas estratégias primeiro no modo Demo. O Real exige a conta conectada em Conexão.</TutorialCallout>
    </> },
  { id: 'dashboard', icon: LayoutDashboard, title: 'Visão geral do painel', keywords: 'painel home operação abas',
    description: 'Conheça o painel: as informações principais ficam reunidas na Operação.',
    render: () => <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TutorialStepCard icon={Wallet} title="Banca">Saldo atual do modo selecionado.</TutorialStepCard>
        <TutorialStepCard icon={TrendingUp} title="Resultado">Resultado da sessão ou desde o último reinício.</TutorialStepCard>
        <TutorialStepCard icon={Activity} title="Operação atual">Entrada em andamento, mesa e status.</TutorialStepCard>
        <TutorialStepCard icon={Target} title="Estratégias">Quantas estão prontas para o sistema usar.</TutorialStepCard>
        <TutorialStepCard icon={BarChart3} title="Desempenho">Gráfico e resumo das últimas operações.</TutorialStepCard>
      </div>
      <Section title="Menu"><TutorialFlow items={['Operação', 'Estratégias', 'Histórico', 'Gestão']} /></Section>
    </> },
  { id: 'strategy', icon: Target, title: 'Criar uma estratégia', keywords: 'padrão entrada mesas manual',
    description: 'A criação acontece em 4 passos, na área Estratégias.',
    render: (a) => <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[['Padrão de leitura', 'O que precisa acontecer antes de entrar: repetição, ausência ou sequência.'], ['Entrada', 'Onde apostar: externas, números específicos ou os dois.'], ['Gerenciamento', 'Global usa a Gestão geral; Individual tem ficha e gales próprios.'], ['Mesas e revisão', 'Escolha as mesas, confira o resumo e salve.']].map(([t, d], i) => <div key={t} className="rounded-xl bg-card/70 p-4"><span className="text-xs font-semibold text-primary">Passo {i + 1}</span><h4 className="mt-1 text-[15px] font-semibold">{t}</h4><p className="mt-1.5 text-sm text-muted-foreground">{d}</p></div>)}
      </div>
      <TutorialCallout>Depois de salvar, ative a estratégia na lista para que o sistema a utilize.</TutorialCallout>
      {a.createStrategy && <Button type="button" onClick={a.createStrategy}><Target />Criar estratégia</Button>}
    </> },
  { id: 'chips', icon: Coins, title: 'Ficha, Gale e Ciclo', keywords: 'ficha gale ciclo exposição',
    description: 'Três conceitos que definem os valores de cada entrada. Configure-os em Gestão.',
    render: () => <>
      <div className={grid3}>
        <TutorialStepCard icon={Coins} title="Ficha">Valor base utilizado na entrada.</TutorialStepCard>
        <TutorialStepCard icon={Repeat} title="Gale">Define novas tentativas após uma perda, multiplicando a ficha. Ex.: 2 gales com 2× → 1, 2, 4.</TutorialStepCard>
        <TutorialStepCard icon={Layers} title="Ciclo">Controla a sequência de operações: após perder todos os gales, reinicia com a ficha multiplicada.</TutorialStepCard>
      </div>
      <TutorialCallout title="Exposição máxima">A Gestão calcula o pior cenário possível (ficha + gales + ciclos). Gales não garantem recuperação de perdas.</TutorialCallout>
    </> },
  { id: 'stops', icon: ShieldCheck, title: 'Stop Win e Stop Loss', keywords: 'limite stop meta perda',
    description: 'Limites globais que encerram a sessão automaticamente. O saldo ao ligar o sistema vira a base.',
    render: () => <>
      <div className="grid gap-3 sm:grid-cols-2">
        <TutorialStepCard title="Stop Win">Encerra a sessão ao atingir o limite positivo definido.</TutorialStepCard>
        <TutorialStepCard title="Stop Loss">Encerra a sessão ao atingir o limite de perda definido.</TutorialStepCard>
      </div>
      <div className="rounded-xl bg-card/70 p-5" aria-hidden>
        {[['Stop Win', 'bg-success/60', 'base + limite'], ['Base', 'bg-muted-foreground/40', 'saldo ao ligar'], ['Stop Loss', 'bg-destructive/60', 'base − limite']].map(([l, c, d]) => <div key={l} className="flex items-center gap-3 py-2"><span className="w-20 text-sm font-medium">{l}</span><span className={`h-px flex-1 ${c}`} /><span className="w-28 text-right text-xs text-muted-foreground">{d}</span></div>)}
      </div>
      <TutorialCallout>Use 0 para desativar um limite. Stop Win e Stop Loss controlam o sistema inteiro, não uma estratégia específica.</TutorialCallout>
    </> },
  { id: 'generator', icon: BrainCircuit, title: 'Gerador automático (IA)', keywords: 'gerador ia modelos automático',
    description: 'O gerador analisa os dados disponíveis e cria modelos de estratégia automaticamente.',
    render: () => <>
      <TutorialFlow items={['Dados', 'Análise', 'Modelo', 'Estratégia']} />
      <Section title="Como usar"><TutorialSteps items={[['Escolha as mesas', 'Fica em Estratégias, no Gerador.'], ['Defina o tipo de entrada', 'Externas, números ou misturadas.'], ['Atualize a criação', 'O progresso aparece em cada mesa.']]} /></Section>
      <TutorialCallout>Gerar modelos não inicia operações — você ainda precisa ligar o sistema. Estratégias automáticas podem ser ativadas, pausadas ou excluídas, mas não editadas.</TutorialCallout>
    </> },
  { id: 'power', icon: Power, title: 'Iniciar a operação', keywords: 'ligar desligar sistema sessão',
    description: 'O botão principal fica na Operação. O sistema só começa quando você comandar.',
    render: () => <>
      <TutorialSteps items={[['Escolha Demo ou Real'], ['Confirme a conexão, quando necessária'], ['Selecione e configure estratégias', 'Pelo menos uma precisa estar ativa.'], ['Clique em "Ligar sistema"']]} />
      <div className="flex flex-col items-start gap-2 rounded-xl bg-card/70 p-5 text-sm">
        <span className="rounded-lg bg-muted px-3 py-1.5 text-muted-foreground">Sistema desligado</span><span className="pl-4 text-muted-foreground">↓</span>
        <span className="rounded-lg bg-primary/10 px-3 py-1.5 font-medium text-primary">Ligar sistema</span><span className="pl-4 text-muted-foreground">↓</span>
        <span className="rounded-lg bg-success/10 px-3 py-1.5 font-medium text-success">Sistema operando</span>
      </div>
      <TutorialCallout>"Desligar sistema" para as novas entradas. Após Stop Win ou Stop Loss aparece "Iniciar nova sessão".</TutorialCallout>
    </> },
  { id: 'follow', icon: Activity, title: 'Acompanhar operações', keywords: 'histórico feed resultado mesa',
    description: 'Acompanhe cada entrada em tempo real. Os detalhes completos ficam no Histórico.',
    render: (a) => <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[['Operação atual', 'Entrada em andamento.'], ['Resultado', 'Ganho, perda ou aguardando.'], ['Estratégia', 'Qual regra fez a entrada.'], ['Mesa', 'Em qual roleta.'], ['Status', 'Etapa e confirmação.'], ['Histórico', 'Filtros, busca e gráfico da banca.']].map(([t, d]) => <TutorialStepCard key={t} title={t}>{d}</TutorialStepCard>)}
      </div>
      {a.openHistory && <Button type="button" onClick={a.openHistory}><History />Abrir Histórico</Button>}
    </> },
  { id: 'management', icon: Settings2, title: 'Gestão e relatórios', keywords: 'gestão relatório banca ordem configuração',
    description: 'Banca, ficha, exposição, limites e evolução da banca reunidos em três áreas.',
    render: (a) => <>
      <div className={grid3}>
        <TutorialStepCard icon={Settings2} title="Gestão">Ficha, gales, ciclos, exposição, Stop Win e Stop Loss.</TutorialStepCard>
        <TutorialStepCard icon={History} title="Histórico">Todas as operações com resultado e detalhes.</TutorialStepCard>
        <TutorialStepCard icon={BarChart3} title="Desempenho">Evolução da banca no gráfico.</TutorialStepCard>
      </div>
      <Section title="Ordem recomendada"><TutorialSteps items={[['Comece no modo Demo'], ['Configure a Gestão global'], ['Crie uma estratégia ou use o Gerador'], ['Ative a estratégia'], ['Ligue o sistema na Operação'], ['Acompanhe no Histórico']]} /></Section>
      <div className="flex flex-col gap-3 rounded-xl bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2"><ListChecks className="h-5 w-5 text-primary" /><p className="font-semibold">Pronto para começar.</p></div>{a.openOperation && <Button type="button" onClick={a.openOperation}>Ir para Operação</Button>}</div>
    </> },
];

/** Título, descrição e palavras-chave vêm da base compartilhada com o Assistente OperAI. */
export const TUTORIAL_STEPS: TutorialStepDef[] = RAW_STEPS.map((s) => { const k = knowledgeById(s.id); return k ? { ...s, title: k.title, description: k.description, keywords: k.keywords } : s; });
