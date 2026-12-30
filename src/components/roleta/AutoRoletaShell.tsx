import { AcademyClassroom } from '@/components/roleta/AcademyClassroom';
import { GraduationCap } from 'lucide-react';
import { isBaccaratEnabled } from '@/lib/baccarat';
import { OneWinSignupCta } from '@/components/roleta/OneWinSignupCta';
import type { LucideIcon } from 'lucide-react';
import { BookOpen, Link2, BrainCircuit, Activity, History, SlidersHorizontal, Wand2, Menu, Filter, Sigma, Users, PanelLeftClose, PanelLeftOpen, Rocket, Spade, Gauge } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import type { UiState } from '@/lib/autoRoletaUiState';
import { Button } from '@/components/ui/button';
import { AutoRoletaUserMenu } from '@/components/roleta/AutoRoletaUserMenu';
import { FastPlayBotButton } from '@/components/roleta/FastPlayBotButton';
import { StatusBadge } from '@/components/roleta/AutoRoletaStatus';
import { cn } from '@/lib/utils';
import { AutoRoletaLogo, AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PlanBadge } from '@/components/roleta/light/PlanBadge';

export type AutoRoletaSection = 'overview' | 'strategies' | 'operations' | 'management' | 'masaniello' | 'entry' | 'community' | 'academy' | 'connection' | 'settings';

const items: { id: AutoRoletaSection; label: string; icon: LucideIcon; demoOnly?: boolean }[] = [
  { id: 'overview', label: 'Operação', icon: Activity },
  { id: 'strategies', label: 'Estratégias', icon: BrainCircuit },
  { id: 'operations', label: 'Histórico', icon: History },
  { id: 'management', label: 'Gestão', icon: SlidersHorizontal },
  { id: 'masaniello', label: 'Masaniello / Gerenci', icon: Sigma },
  { id: 'entry', label: 'Condição de Entrada', icon: Filter },
  { id: 'community', label: 'Estratégias da Comunidade', icon: Users },
  { id: 'academy', label: 'Videoaulas', icon: GraduationCap },
  // 'connection' e 'settings' existem só para o acesso /light (menu inferior simplificado);
  // no produto completo ficam sempre escondidas (ver restrictedSections em RoletaAutomato.tsx).
  { id: 'connection', label: 'Conexão', icon: Link2 },
  { id: 'settings', label: 'Mais', icon: Menu },
];

export function AutoRoletaShell({ userId, mode, onModeChange, section, onSectionChange, botState, balanceLabel, balance, compact = false, onTutorial, onGuide, children, onSignedOut, connection, restrictedSections, lightMode = false, planBadge, lockedDemo = false, onFullModeAllowed }: {
  connection?: { connected: boolean | null; onOpen: () => void };
  userId: string;
  mode: AutoMode;
  onModeChange: (mode: AutoMode) => void;
  section: AutoRoletaSection;
  onSectionChange: (section: AutoRoletaSection) => void;
  botState: UiState;
  balanceLabel: string;
  balance: string;
compact?: boolean;
  onTutorial?: () => void;
  onGuide?: () => void;
  children: React.ReactNode;
  onSignedOut: () => void;
  /** Seções escondidas do menu (também usado para tirar 'connection'/'settings' do produto completo). */
  restrictedSections?: AutoRoletaSection[];
  /** Acesso /light: casca visual simplificada (sem menu lateral, navegação só por uma barra inferior). */
  lightMode?: boolean;
  /** Selo do plano atual, mostrado no cabeçalho do /light (sempre visível, abre a tela de Planos). */
  planBadge?: { planSlug: string | null | undefined; onClick: () => void };
  /** Lead do funil: trava a apresentação em "Demo" e esconde o seletor Demo/Real (Real bloqueado). */
  lockedDemo?: boolean;
  /** "Modo completo": retorna true se o plano libera (navega); false abre o CTA e cancela a navegação. */
  onFullModeAllowed?: () => boolean;
}) {
  const visibleItems = items.filter((item) => (!item.demoOnly || mode === 'demo') && !restrictedSections?.includes(item.id));
  const overview = section === 'overview';
  const [collapsed, setCollapsed] = useState(() => compact || (typeof window !== 'undefined' && window.innerWidth < 1280));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = visibleItems.find((item) => item.id === section);

  const navButton = (opts: { key: string; label: string; icon: LucideIcon; active?: boolean; onClick: () => void; mini: boolean; dot?: string; badge?: string }) => {
    const Icon = opts.icon;
    const btn = <button key={opts.key} type="button" onClick={opts.onClick} aria-current={opts.active ? 'page' : undefined} aria-label={opts.mini ? opts.label : undefined}
      className={cn('group relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-surface-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', opts.mini && 'justify-center px-0', opts.active && 'bg-surface-muted text-foreground')}>
      {opts.active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-primary" aria-hidden="true" />}
      <span className="relative"><Icon className={cn('h-[18px] w-[18px] shrink-0', opts.active && 'text-primary')} />{opts.dot && <span className={cn('absolute -right-1 -top-1 h-2 w-2 rounded-full', opts.dot)} aria-hidden="true" />}</span>
      {!opts.mini && <span className="truncate">{opts.label}</span>}
      {opts.badge && !opts.mini && <span className="ml-auto rounded-full border border-primary/50 bg-primary/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-primary">{opts.badge}</span>}
    </button>;
    return opts.mini ? <Tooltip key={opts.key}><TooltipTrigger asChild>{btn}</TooltipTrigger><TooltipContent side="right">{opts.label}</TooltipContent></Tooltip> : btn;
  };

  const connDot = connection ? (connection.connected ? 'bg-success' : connection.connected === false ? 'bg-warning' : 'bg-muted-foreground') : undefined;

  const navigateTo = useNavigate();
  const navContent = (mini: boolean, after?: () => void) => {
    const run = (fn: () => void) => () => { fn(); after?.(); };
    return <>
      <nav className="space-y-1" aria-label="Seções da OperAI">{visibleItems.map((item) => navButton({ key: item.id, label: item.label, icon: item.icon, active: section === item.id, onClick: run(() => onSectionChange(item.id)), mini }))}</nav>
      <div className="my-4 h-px bg-surface-line" />
      <div className="space-y-1">
        {connection && navButton({ key: 'conn', label: 'Conexão', icon: Link2, onClick: run(connection.onOpen), mini, dot: connDot })}
        {navButton({ key: 'crash', label: 'AutoCrash', icon: Rocket, onClick: run(() => navigateTo('/autoroleta/crash')), mini, badge: 'Novo', dot: 'bg-primary animate-pulse' })}
        {isBaccaratEnabled() && navButton({ key: 'baccarat', label: 'AutoBaccarat', icon: Spade, onClick: run(() => navigateTo('/autoroleta/baccarat')), mini, badge: 'Novo', dot: 'bg-primary animate-pulse' })}
        {onTutorial && navButton({ key: 'tut', label: 'Tutorial', icon: BookOpen, onClick: run(onTutorial), mini })}
        <OneWinSignupCta mini={mini} onClick={after} />
      </div>
      <div className="mt-auto space-y-1 pt-4">
        {onGuide && navButton({ key: 'guide', label: 'Configuração guiada', icon: Wand2, onClick: run(onGuide), mini })}
        {navButton({ key: 'light', label: 'Modo simplificado', icon: Gauge, onClick: run(() => navigateTo('/light')), mini })}
      </div>
    </>;
  };

  return <div className={cn('roleta-theme min-h-[100svh] overflow-x-hidden font-sans text-foreground', overview ? 'bg-canvas' : 'bg-background')}>
    {!lightMode && <aside className={cn('fixed inset-y-0 left-0 z-40 hidden flex-col bg-surface px-3 pb-4 transition-[width] duration-200 lg:flex', collapsed ? 'w-[72px]' : 'w-60')}>
      <div className={cn('flex h-16 items-center gap-2', collapsed ? 'justify-center' : 'justify-between px-2')}>
        {collapsed ? <AutoRoletaMark className="h-8 w-8" /> : <div className="flex min-w-0 items-center gap-2"><AutoRoletaMark className="h-8 w-8" /><span className="truncate font-display text-base font-semibold">OperAI</span></div>}
        {!collapsed && <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="Recolher menu" onClick={() => setCollapsed(true)}><PanelLeftClose className="h-4 w-4" /></Button>}
      </div>
      {collapsed && <Button variant="ghost" size="icon" className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-label="Expandir menu" onClick={() => setCollapsed(false)}><PanelLeftOpen className="h-4 w-4" /></Button>}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">{navContent(collapsed)}</div>
    </aside>}

    {!lightMode && <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent side="left" className="roleta-theme flex w-72 flex-col border-0 bg-surface p-4 text-foreground">
        <SheetTitle className="flex items-center gap-2 px-2 pb-4"><AutoRoletaMark className="h-8 w-8" /><span className="font-display text-base font-semibold">OperAI</span></SheetTitle>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{navContent(false, () => setDrawerOpen(false))}</div>
      </SheetContent>
    </Sheet>}

    <div className={cn('min-h-[100svh] transition-[padding] duration-200', lightMode ? 'pb-16' : collapsed ? 'lg:pl-[72px]' : 'lg:pl-60')}>
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-xl">
        {lightMode ? (
          <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <AutoRoletaMark className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <p className="truncate font-display text-base font-extrabold leading-none">OPER<span className="text-primary">AI</span></p>
                <p className="mt-1 truncate text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Inteligência quantitativa</p>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <FastPlayBotButton />
              {planBadge && <PlanBadge planSlug={planBadge.planSlug} onClick={planBadge.onClick} />}
              {connection && <button type="button" onClick={connection.onOpen} className="hidden items-center gap-2 rounded-full border border-surface-line bg-surface-muted/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground md:flex" aria-label="Conexão com a corretora">
                <span className={cn('h-2 w-2 rounded-full', connDot)} aria-hidden="true" />{connection.connected ? 'Conectado' : connection.connected === false ? 'Conectar conta' : 'Verificando…'}
              </button>}
              <div className="hidden min-w-0 flex-col items-end rounded-xl border border-surface-line bg-surface-muted/60 px-3 py-1 sm:flex" aria-live="polite" title={`${balanceLabel}: ${balance}`}>
                <span className={cn('text-[10px] font-medium uppercase tracking-wider', mode === 'real' ? 'text-success' : 'text-warning')}>{balanceLabel}</span>
                <span className="max-w-[140px] truncate font-display text-sm font-semibold tabular-nums text-foreground">{balance}</span>
              </div>
              {lockedDemo ? <div className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary" aria-label="Modo demonstração"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Demo</div> : <div className="flex rounded-full bg-surface-muted p-1" aria-label="Selecionar modo"><Button size="sm" variant={mode === 'demo' ? 'default' : 'ghost'} onClick={() => onModeChange('demo')} className="h-7 rounded-full px-3">Demo</Button><Button size="sm" variant={mode === 'real' ? 'default' : 'ghost'} onClick={() => onModeChange('real')} className="h-7 rounded-full px-3">Real</Button></div>}
              {onGuide && <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground" aria-label="Configuração guiada" onClick={onGuide}><Wand2 className="h-[18px] w-[18px]" /></Button></TooltipTrigger><TooltipContent>Configuração guiada</TooltipContent></Tooltip>}
              <Button size="sm" variant="outline" className="hidden rounded-full border-primary/40 text-xs text-primary hover:bg-primary/10 sm:inline-flex" onClick={() => { if (onFullModeAllowed && !onFullModeAllowed()) return; navigateTo('/autoroleta'); }}>Modo completo</Button>
              <AutoRoletaUserMenu userId={userId} onSignedOut={onSignedOut} />
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu" onClick={() => setDrawerOpen(true)}><Menu className="h-5 w-5" /></Button>
              <div className="min-w-0"><p className="truncate font-display text-base font-semibold">{current?.label ?? 'OperAI'}</p><StatusBadge state={botState} className="mt-0.5 border-0 bg-transparent p-0 text-[11px]" /></div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <FastPlayBotButton />
              {connection && <span className="hidden items-center gap-2 text-xs text-muted-foreground md:flex" aria-live="polite"><span className={cn('h-2 w-2 rounded-full', connDot)} aria-hidden="true" />{connection.connected ? 'Conectado' : connection.connected === false ? 'Conta não conectada' : 'Verificando…'}</span>}
              <div className="hidden min-w-0 flex-col items-end rounded-xl border border-surface-line bg-surface-muted/60 px-3 py-1 md:flex" aria-live="polite" title={`${balanceLabel}: ${balance}`}>
                <span className={cn('text-[10px] font-medium uppercase tracking-wider', mode === 'real' ? 'text-success' : 'text-warning')}>{balanceLabel}</span>
                <span className="max-w-[160px] truncate font-display text-sm font-semibold tabular-nums text-foreground">{balance}</span>
              </div>
              {lockedDemo ? <div className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary" aria-label="Modo demonstração"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Demo</div> : <div className="flex rounded-full bg-surface-muted p-1" aria-label="Selecionar modo"><Button size="sm" variant={mode === 'demo' ? 'default' : 'ghost'} onClick={() => onModeChange('demo')} className="h-7 rounded-full px-3">Demo</Button><Button size="sm" variant={mode === 'real' ? 'default' : 'ghost'} onClick={() => onModeChange('real')} className="h-7 rounded-full px-3">Real</Button></div>}
              <Button size="sm" variant="outline" className="hidden rounded-full text-xs sm:inline-flex" onClick={() => navigateTo('/light')}>Modo simplificado</Button>
              <AutoRoletaUserMenu userId={userId} onSignedOut={onSignedOut} />
            </div>
          </div>
        )}
      </header>
      <main className={cn('mx-auto w-full max-w-[1480px] px-4 py-5 lg:px-6', compact && 'max-w-6xl')}>{section === 'academy' && <AcademyClassroom key={userId} userId={userId} />}{children}</main>
    </div>

    {lightMode && <nav className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-surface-line bg-surface/95 backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Navegação">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const active = section === item.id;
        const label = item.id === 'overview' ? 'Painel' : item.id === 'community' ? 'Comunidade' : item.label;
        return <button key={item.id} type="button" onClick={() => onSectionChange(item.id)} aria-current={active ? 'page' : undefined}
          className={cn('flex min-w-0 flex-1 flex-col items-center gap-1 px-0.5 py-2.5 text-[9px] font-medium text-muted-foreground transition-colors min-[375px]:text-[10px] sm:text-[11px]', item.id === 'community' && 'bg-primary/5 text-primary', active && 'bg-primary/10 text-primary')}>
          <Icon className="h-[19px] w-[19px] shrink-0" />
          <span className="max-w-full truncate">{label}</span>
        </button>;
      })}
    </nav>}
  </div>;
}