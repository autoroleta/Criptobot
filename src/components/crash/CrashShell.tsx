import { OneWinSignupCta } from '@/components/roleta/OneWinSignupCta';
import type { LucideIcon } from 'lucide-react';
import { BookOpen, Link2, BrainCircuit, Activity, History, SlidersHorizontal, Menu, Filter, Sigma, PanelLeftClose, PanelLeftOpen, CircleDot } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { AutoRoletaUserMenu } from '@/components/roleta/AutoRoletaUserMenu';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type CrashSection = 'op' | 'strat' | 'hist' | 'gestao' | 'masaniello' | 'entry' | 'conn' | 'tut' | 'analise';

const items: { id: CrashSection; label: string; icon: LucideIcon }[] = [
  { id: 'op', label: 'Operação', icon: Activity },
  { id: 'strat', label: 'Estratégias', icon: BrainCircuit },
  { id: 'hist', label: 'Histórico', icon: History },
  { id: 'gestao', label: 'Gestão', icon: SlidersHorizontal },
  { id: 'masaniello', label: 'Masaniello / Gerenci', icon: Sigma },
  { id: 'entry', label: 'Condição de Entrada', icon: Filter },
];
export const CRASH_SECTION_LABELS: Record<CrashSection, string> = {
  op: 'Operação', strat: 'Estratégias', hist: 'Histórico', gestao: 'Gestão', masaniello: 'Masaniello / Gerenci.App', entry: 'Condição de Entrada', conn: 'Conexão', tut: 'Tutorial', analise: 'Análise',
};

export function CrashShell({ userId, mode, onModeChange, section, onSectionChange, status, balanceLabel, balance, balanceExtra, conn, headerExtra, children, title = 'AutoCrash', extraNav = [], extraSections = [] }: {
  extraSections?: { id: CrashSection; label: string; icon: LucideIcon }[];
  title?: string; extraNav?: { key: string; label: string; icon: LucideIcon; to: string }[];
  userId: string; mode: 'demo' | 'real'; onModeChange: (m: 'demo' | 'real') => void;
  section: CrashSection; onSectionChange: (s: CrashSection) => void;
  status: { text: string; tone: string }; balanceLabel: string; balance: string; balanceExtra?: React.ReactNode;
  conn: { text: string; dot: string }; headerExtra?: React.ReactNode; children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1280);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const navButton = (o: { key: string; label: string; icon: LucideIcon; active?: boolean; onClick: () => void; mini: boolean; dot?: string }) => {
    const Icon = o.icon;
    const btn = <button key={o.key} type="button" onClick={o.onClick} aria-current={o.active ? 'page' : undefined} aria-label={o.mini ? o.label : undefined}
      className={cn('group relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-surface-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', o.mini && 'justify-center px-0', o.active && 'bg-surface-muted text-foreground')}>
      {o.active && <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full bg-primary" aria-hidden="true" />}
      <span className="relative"><Icon className={cn('h-[18px] w-[18px] shrink-0', o.active && 'text-primary')} />{o.dot && <span className={cn('absolute -right-1 -top-1 h-2 w-2 rounded-full', o.dot)} aria-hidden="true" />}</span>
      {!o.mini && <span className="truncate">{o.label}</span>}
    </button>;
    return o.mini ? <Tooltip key={o.key}><TooltipTrigger asChild>{btn}</TooltipTrigger><TooltipContent side="right">{o.label}</TooltipContent></Tooltip> : btn;
  };

  const navContent = (mini: boolean, after?: () => void) => {
    const run = (fn: () => void) => () => { fn(); after?.(); window.scrollTo({ top: 0 }); };
    return <>
      <nav className="space-y-1" aria-label={`Seções do ${title}`}>{[...items, ...extraSections].map((i) => navButton({ key: i.id, label: i.label, icon: i.icon, active: section === i.id, onClick: run(() => onSectionChange(i.id)), mini }))}</nav>
      <div className="my-4 h-px bg-surface-line" />
      <div className="space-y-1">
        {navButton({ key: 'conn', label: 'Conexão', icon: Link2, active: section === 'conn', onClick: run(() => onSectionChange('conn')), mini, dot: conn.dot })}
        {navButton({ key: 'roleta', label: 'Roleta', icon: CircleDot, onClick: run(() => navigate('/autoroleta')), mini })}
        {extraNav.map((x) => navButton({ key: x.key, label: x.label, icon: x.icon, onClick: run(() => navigate(x.to)), mini }))}
        {navButton({ key: 'tut', label: 'Tutorial', icon: BookOpen, active: section === 'tut', onClick: run(() => onSectionChange('tut')), mini })}
        <OneWinSignupCta mini={mini} onClick={after} />
      </div>
    </>;
  };

  return <div className="roleta-theme min-h-[100svh] overflow-x-hidden bg-background font-sans text-foreground">
    <aside className={cn('fixed inset-y-0 left-0 z-40 hidden flex-col bg-surface px-3 pb-4 transition-[width] duration-200 lg:flex', collapsed ? 'w-[72px]' : 'w-60')}>
      <div className={cn('flex h-16 items-center gap-2', collapsed ? 'justify-center' : 'justify-between px-2')}>
        {collapsed ? <AutoRoletaMark className="h-8 w-8" /> : <div className="flex min-w-0 items-center gap-2"><AutoRoletaMark className="h-8 w-8" /><span className="truncate font-display text-base font-semibold">{title}</span></div>}
        {!collapsed && <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="Recolher menu" onClick={() => setCollapsed(true)}><PanelLeftClose className="h-4 w-4" /></Button>}
      </div>
      {collapsed && <Button variant="ghost" size="icon" className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-label="Expandir menu" onClick={() => setCollapsed(false)}><PanelLeftOpen className="h-4 w-4" /></Button>}
      <div className="flex flex-1 flex-col pt-2">{navContent(collapsed)}</div>
    </aside>

    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent side="left" className="roleta-theme flex w-72 flex-col border-0 bg-surface p-4 text-foreground">
        <SheetTitle className="flex items-center gap-2 px-2 pb-4"><AutoRoletaMark className="h-8 w-8" /><span className="font-display text-base font-semibold">{title}</span></SheetTitle>
        <div className="flex flex-1 flex-col">{navContent(false, () => setDrawerOpen(false))}</div>
      </SheetContent>
    </Sheet>

    <div className={cn('min-h-[100svh] transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-60')}>
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu" onClick={() => setDrawerOpen(true)}><Menu className="h-5 w-5" /></Button>
            <div className="min-w-0"><p className="truncate font-display text-base font-semibold">{CRASH_SECTION_LABELS[section]}</p>
              <p className={cn('truncate text-[11px] font-medium', status.tone)}>● {status.text}</p></div>
          </div>
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <span className="hidden items-center gap-2 text-xs text-muted-foreground md:flex" aria-live="polite"><span className={cn('h-2 w-2 rounded-full', conn.dot)} aria-hidden="true" />{conn.text}</span>
            <div className="mr-auto flex min-w-0 items-center gap-1 rounded-xl border border-surface-line bg-surface-muted/60 px-3 py-1 sm:mr-0" aria-live="polite">
              <div className="flex flex-col items-start sm:items-end">
                <span className={cn('text-[10px] font-medium uppercase tracking-wider', mode === 'real' ? 'text-success' : 'text-muted-foreground')}>{balanceLabel}</span>
                <span className="max-w-[160px] truncate font-display text-sm font-semibold tabular-nums">{balance}</span>
              </div>{balanceExtra}
            </div>
            {headerExtra}
            <div className="flex rounded-full bg-surface-muted p-1" aria-label="Selecionar modo">
              <Button size="sm" variant={mode === 'demo' ? 'default' : 'ghost'} onClick={() => onModeChange('demo')} className="h-7 rounded-full px-3">Demo</Button>
              <Button size="sm" variant="ghost" onClick={() => onModeChange('real')} className={cn('h-7 rounded-full px-3', mode === 'real' && 'bg-success text-success-foreground hover:bg-success/90')}>Real</Button>
            </div>
            <AutoRoletaUserMenu userId={userId} onSignedOut={() => navigate('/autoroleta')} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1480px] px-4 py-5 lg:px-6">{children}</main>
    </div>
  </div>;
}
