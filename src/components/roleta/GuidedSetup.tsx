import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, BrainCircuit, Check, CheckCircle2, Landmark, Link2, Loader2, Rocket, ShieldCheck, Sparkles } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import { ChoiceCard, ChoiceGrid, GuidedSetupShell, HighlightPanel, Notice, PanelFrame, StepList, WizardFooter } from './guided/GuidedSetupParts';

export type GuideStage = 'welcome' | 'mode' | 'strategy' | 'management' | 'activate';

const stepIndex: Record<GuideStage, number> = { welcome: 0, mode: 1, strategy: 2, management: 3, activate: 4 };

export function GuidedSetup({ open, onClose, mode, onModeChange, hasActiveLicense, automaticPanel, automaticReady, onStartAutomatic, managementPanel, onSaveManagement, connected, connecting, onOpenConnection, onActivate }: {
  open: boolean;
  onClose: () => void;
  mode: AutoMode;
  onModeChange: (mode: AutoMode) => void;
  /** null enquanto a licença ainda não foi confirmada; false bloqueia o Demo, igual ao resto do app. */
  hasActiveLicense: boolean | null;
  automaticPanel: ReactNode;
  automaticReady: boolean;
  onStartAutomatic: () => Promise<boolean>;
  managementPanel: ReactNode;
  onSaveManagement: () => Promise<boolean>;
  /** Conta da corretora já conectada e confirmada (oneWinConnected). */
  connected: boolean | null;
  /** Um popup de conexão já está sendo exibido (desabilita o botão para não abrir dois). */
  connecting: boolean;
  onOpenConnection: () => void;
  /** Liga o sistema no modo atual. true = ligou com sucesso (o guia navega para o Histórico e fecha). */
  onActivate: () => Promise<boolean>;
}) {
  const [stage, setStage] = useState<GuideStage>('welcome');
  const [chosenMode, setChosenMode] = useState<AutoMode>(mode);
  const [starting, setStarting] = useState(false);
  const [activating, setActivating] = useState(false);

  useEffect(() => { if (open) { setStage('welcome'); setChosenMode(hasActiveLicense === false ? 'real' : mode); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // A regra "Demo só para assinantes" vale também aqui: se a licença cair durante o guia, trava em Real.
  useEffect(() => { if (hasActiveLicense === false && chosenMode === 'demo') setChosenMode('real'); }, [hasActiveLicense, chosenMode]);

  if (!open) return null;

  const close = () => { setStage('welcome'); onClose(); };
  const current = stepIndex[stage];

  return <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
    <DialogContent className="roleta-theme h-[100dvh] max-h-[100dvh] w-full max-w-none gap-0 overflow-hidden rounded-none border-0 bg-background p-0 font-sans text-foreground sm:h-auto sm:max-h-[88vh] sm:w-[calc(100%-48px)] sm:max-w-[1040px] sm:rounded-[var(--radius-card)] sm:border sm:border-border/60 [&>button:last-child]:hidden">
      {stage === 'welcome' && <GuidedSetupShell current={current} onClose={close} title="Sua operação, configurada pela nossa IA" description="Em poucos passos simples você deixa tudo pronto: ambiente, estratégia e ativação. Sem termos técnicos — nós explicamos cada etapa."
        footer={<WizardFooter back={{ label: 'Agora não', onClick: close, icon: false }} next={{ label: 'Começar configuração guiada', icon: Sparkles, onClick: () => setStage('mode') }} />}>
        <HighlightPanel icon={Sparkles} title="Rápido, simples e guiado">
          Nossa inteligência artificial já analisa as mesas e sugere os melhores padrões. Você só confirma as escolhas — leva menos de 3 minutos.
        </HighlightPanel>
        <div className="mt-6">
          <StepList items={['Escolher o ambiente de operação', 'Deixar a IA montar sua estratégia', 'Definir como gerenciar sua banca', 'Conectar sua conta e ativar']} />
        </div>
      </GuidedSetupShell>}

      {stage === 'mode' && <GuidedSetupShell current={current} onClose={close} title="Onde você quer operar?" description="O ambiente define se as operações são simuladas (Demo) ou reais, com saldo de verdade (Real). Você pode trocar depois pelo seletor no topo."
        footer={<WizardFooter back={{ onClick: () => setStage('welcome') }} next={{ label: 'Continuar', onClick: () => { if (chosenMode !== mode) onModeChange(chosenMode); setStage('strategy'); } }} />}>
        {hasActiveLicense === false
          ? <>
            <Notice>O modo Demo é exclusivo para assinantes. Sua configuração guiada segue direto no modo Real — é onde suas operações realmente acontecem.</Notice>
            <ChoiceGrid label="Modo de operação"><ChoiceCard selected icon={Landmark} title="Real" text="Execute operações usando a conta conectada." points={['Requer conta conectada', 'Usa saldo real', 'Só inicia quando você ativar']} onClick={() => setChosenMode('real')} /></ChoiceGrid>
          </>
          : <ChoiceGrid label="Modo de operação">
            <ChoiceCard selected={chosenMode === 'demo'} onClick={() => setChosenMode('demo')} icon={Sparkles} title="Demo" badge="Recomendado para começar" text="Teste estratégias em ambiente de demonstração, sem operações reais." points={['Banca simulada', 'Ideal para conhecer o sistema', 'Resultados reais das mesas com operações simuladas']} />
            <ChoiceCard selected={chosenMode === 'real'} onClick={() => setChosenMode('real')} icon={Landmark} title="Real" text="Execute operações usando a conta conectada." points={['Requer conta conectada', 'Usa saldo real', 'Só inicia quando você ativar']} />
          </ChoiceGrid>}
      </GuidedSetupShell>}

      {stage === 'strategy' && <GuidedSetupShell current={current} onClose={close} title="Deixe a IA montar sua estratégia" description="Nossa inteligência artificial analisa milhares de rodadas em tempo real e gera os padrões com maior chance de acerto. Você só escolhe as mesas — o resto é automático."
        footer={<WizardFooter back={{ onClick: () => setStage('mode'), disabled: starting }} next={{ label: starting ? 'Salvando...' : 'Salvar e ligar a IA', disabled: !automaticReady || starting, icon: starting ? Loader2 : BrainCircuit, onClick: async () => { setStarting(true); const ok = await onStartAutomatic(); setStarting(false); if (ok) setStage('management'); } }} />}>
        <HighlightPanel icon={BrainCircuit} title="100% gerado por IA">Esta etapa cria estratégias automaticamente a partir dos padrões com melhor desempenho. Modelos manuais ficam disponíveis depois, na aba Estratégias.</HighlightPanel>
        <div className="mt-6"><PanelFrame>{automaticPanel}</PanelFrame></div>
      </GuidedSetupShell>}

      {stage === 'management' && <GuidedSetupShell current={current} onClose={close} title="Como quer gerenciar sua banca?" description="A gestão define quanto entrar em cada operação, quantas tentativas fazer e quando parar — para ganhos (Stop Win) e para perdas (Stop Loss)."
        footer={<WizardFooter back={{ onClick: () => setStage('strategy') }} next={{ label: starting ? 'Salvando...' : 'Salvar gestão', disabled: starting, icon: Check, onClick: async () => { setStarting(true); const ok = await onSaveManagement(); setStarting(false); if (ok) setStage('activate'); } }} />}>
        <PanelFrame>{managementPanel}</PanelFrame>
      </GuidedSetupShell>}

      {stage === 'activate' && <GuidedSetupShell current={current} onClose={close} title="Conecte sua conta e ative" description="Último passo: conecte a conta da corretora que vai operar e ative o sistema. Assim que ativar, você já acompanha tudo em tempo real no Histórico."
        footer={<Button variant="ghost" className="h-11 w-full sm:w-auto" disabled={activating} onClick={() => setStage('management')}><ArrowLeft />Voltar</Button>}>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-surface p-5 ring-1 ring-border/60 sm:p-6">
            <div className="flex items-start gap-3">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${connected ? 'bg-success/15 text-success' : 'bg-primary/15 text-primary'}`}>{connected ? <ShieldCheck className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}</span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-semibold">{connected ? 'Conta conectada' : 'Criar conta na corretora'}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{connected ? 'Sua conta já está vinculada e pronta para operar.' : 'É pelo link oficial da corretora que suas operações acontecem. Leva menos de 1 minuto.'}</p>
              </div>
              {connected && <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />}
            </div>
            {!connected && <Button type="button" className="mt-5 h-auto min-h-12 w-full whitespace-normal py-3 text-base font-semibold" disabled={connecting} onClick={onOpenConnection}>{connecting ? <Loader2 className="animate-spin" /> : <Link2 />}Criar conta na corretora</Button>}
          </div>

          <div className="rounded-[var(--radius-card)] bg-surface p-5 ring-1 ring-border/60 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><Rocket className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-semibold">Ativar operações</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Ao ativar, o sistema passa a operar sozinho seguindo a estratégia e a gestão que você acabou de definir. Você acompanha cada entrada no Histórico, em tempo real.</p>
              </div>
            </div>
            <Button type="button" className="mt-5 h-auto min-h-12 w-full whitespace-normal py-3 text-base font-semibold" disabled={!connected || activating} onClick={async () => { setActivating(true); const ok = await onActivate(); setActivating(false); if (ok) close(); }}>{activating ? <Loader2 className="animate-spin" /> : <Rocket />}Ativar operações</Button>
            {!connected && <p className="mt-2 text-center text-xs text-muted-foreground">Conecte sua conta acima para liberar a ativação.</p>}
          </div>
        </div>
      </GuidedSetupShell>}
    </DialogContent>
  </Dialog>;
}
