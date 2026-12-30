import { CommunityStrategies } from '@/components/roleta/CommunityStrategies';
import { useHasActiveLicense } from '@/hooks/useHasActiveLicense';
import { useMyPlanSlug } from '@/hooks/useMyPlanSlug';
import { PlansScreen } from '@/components/roleta/light/PlansScreen';
import { LightDashboardNotice } from '@/components/roleta/light/LightDashboardNotice';
import { LightAutomationDialog } from '@/components/roleta/light/LightAutomationDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Settings2 } from 'lucide-react';
import { FunnelConversionModal, type DepositCheckResult } from '@/components/roleta/light/FunnelConversionModal';
import { useUpgradeGateController, UpgradeGateProvider, useUpgradeGate } from '@/components/roleta/upgrade/UpgradeGate';
import { useFunnelDemo } from '@/hooks/useFunnelDemo';
import { PasswordInput } from '@/components/ui/password-input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RoletaHackingOverlay } from '@/components/roleta/RoletaHackingOverlay';
import { RoletaTutorial } from '@/components/roleta/RoletaTutorial';
import { useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, BrainCircuit, CheckCircle2, ChevronDown, ChevronUp,
  Gauge, ListOrdered, Loader2, LockKeyhole, Plus, Power, RefreshCw, Repeat2, ShieldCheck, Target, TimerReset, Trash2, UserPlus, WalletCards, X,
  Check, Clock, ExternalLink, HelpCircle,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { isDefinitiveAuthError } from '@/lib/authCheck';
import { emitFunnelEvent } from '@/lib/funnelEvents';
import { canUseAutomato } from '@/lib/adminFeatures';
import { DEFAULT_CONFIG, useAutomato, type AutomatoConfig } from '@/hooks/useAutomato';
import { useAutoStrategies, type AutoMode, type AutoStrategy, type BetTargetType, type ManagementScope, type ReadingMode, type StrategyItem } from '@/hooks/useAutoStrategies';
import { useAutoStrategyGenerators } from '@/hooks/useAutoStrategyGenerators';
import { EntryKindPicker, entryKindLabel, loadEntryKinds, saveEntryKinds, type EntryKind } from '@/components/roleta/EntryKindPicker';

// Plano gratuito (sem licença ativa): a IA só gera padrões de 2 dúzias / 2 colunas.
const FREE_ENTRY_KINDS: EntryKind[] = ['two_dozens', 'two_columns'];
import { useAutoBot } from '@/hooks/useAutoBot';
import { useDemoManagement } from '@/hooks/useDemoManagement';
import { useDemoReport } from '@/hooks/useDemoReport';
import { useRealReport } from '@/hooks/useRealReport';
import { realDisplayBalance } from '@/lib/realBalanceDisplay';
import { useTutorialHistory } from '@/hooks/useTutorialHistory';
import { useRoletaTables } from '@/hooks/useRoletaTables';
import { ConnectBonusDialog } from '@/components/roleta/ConnectBonusDialog';
import { itemChips } from '@/lib/advancedStrategyItems';
import { AdvancedBetPicker, useAdvancedBetsAllowed } from '@/components/roleta/AdvancedBetPicker';
import { RouletteBettingTable, type TableArea } from '@/components/roleta/RouletteBettingTable';
import { AutomatoOperationsFeed } from '@/components/roleta/AutomatoOperationsFeed';
import { EntryFamilyRanking } from '@/components/roleta/EntryFamilyRanking';
import { AutomatoBalanceChart } from '@/components/roleta/AutomatoBalanceChart';
import { TutorialModal } from '@/components/roleta/TutorialModal';
import { OperaiSupportDrawer } from '@/components/support/OperaiSupportDrawer';
import { TrialExpiredModal } from '@/components/roleta/TrialExpiredModal';
import { OneWinRequiredModal } from '@/components/roleta/OneWinRequiredModal';
import { DemoAccessModal } from '@/components/roleta/DemoAccessModal';
import { FastPlayBotPopup } from '@/components/roleta/FastPlayBotPopup';
import { openPopup } from '@/components/roleta/OneWinLoginModal';
import { OneWinIdIntegrationModal } from '@/components/roleta/OneWinIdIntegrationModal';
import { OneWinConnectionDialog } from '@/components/roleta/OneWinConnectionDialog';
import { CompleteProfileModal } from '@/components/roleta/CompleteProfileModal';
import { ForgotPasswordModal } from '@/components/roleta/ForgotPasswordModal';
import { GuidedSetup } from '@/components/roleta/GuidedSetup';
import { AutoRoletaRegisterModal, type AutoRoletaRegistration } from '@/components/roleta/AutoRoletaRegisterModal';
import { markOnewinIdVerified, useOnewinIdVerified } from '@/hooks/useOnewinIdVerified';
import { useEntitlements } from '@/hooks/useEntitlements';
import { registerWithWhatsapp } from '@/lib/whatsappOtp';
import { ConfirmAccountModal } from '@/components/roleta/ConfirmAccountModal';
import { syncWhatsappSupportOptIn, whatsappOptInSignupMetadata } from '@/lib/whatsappSupportOptIn';
import { WhatsAppOptInPrompt } from '@/components/roleta/WhatsAppOptInPrompt';
import { EntryConditionsPanel } from '@/components/roleta/EntryConditionsPanel';
import { RoletaPlanPicker as MasanielloTab } from '@/components/roleta/RoletaPlanPicker';
import { AutoRoletaShell, type AutoRoletaSection } from '@/components/roleta/AutoRoletaShell';
import { AutoRoletaOverview } from '@/components/roleta/AutoRoletaOverview';
import { AutoRoletaRealConnection } from '@/components/roleta/AutoRoletaRealConnection';
import { AutoRoletaGeneratorPanel, AutoRoletaStrategyLibrary } from '@/components/roleta/AutoRoletaStrategies';
import { SuperIACard } from '@/components/roleta/SuperIACard';
import { DemoAutomaticStrategies, saveDemoAutomation } from '@/components/roleta/DemoAutomaticStrategies';
import { AutoRoletaManagement } from '@/components/roleta/AutoRoletaManagement';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { formatBRL, formatSignedBRL, friendlyTableName } from '@/lib/automatoFormat';
import { groupAutomatoOperations, operationScoreboard } from '@/lib/automatoOperations';
import { betItemsLabel, betSummaryLabel, betTargetLabel, exactNumbersLabel, filterBetItems, isCompatibleBetItem } from '@/lib/automatoBetTargets';
import { toast } from 'sonner';
import { deriveBotState, deriveGeneratorState, deriveRobotConnection } from '@/lib/autoRoletaUiState';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { OperationSchedules, StrategyTimeEntries, TimeEntriesDraftEditor } from '@/components/roleta/OperationSchedules';
import type { AutoListGeneration } from '@/components/roleta/AutoTimeListDialog';
import { normalizeTimeEntries, type TimeEntryDraft } from '@/lib/operationSchedules';
import type { Json } from '@/integrations/supabase/types';
import { isBacBoIdentity, isFreshVerification } from '@/lib/rouletteCatalog';

type BetType = 'duzia' | 'coluna' | 'paridade' | 'metade' | 'zero' | 'cor' | 'numeros';
type House = 'apostaonline' | '1win' | 'betina';
type MainTab = AutoRoletaSection | 'create';
type LegacySavedStrategy = {
  id: string;
  name: string;
  readingMode: ReadingMode;
  readingCount: number;
  readingItems: StrategyItem[];
  betItems: StrategyItem[];
  house: House;
  config: AutomatoConfig;
  updatedAt: string;
  betTargetType?: BetTargetType;
};

const STORAGE_KEY = 'iaroleta_automato_strategy';
const STRATEGIES_KEY = 'iaroleta_automato_saved_strategies';
const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const CHOICES: Record<BetType, { id: string; label: string; numbers: number[] }[]> = {
  duzia: [
    { id: '1a_duzia', label: '1ª dúzia', numbers: Array.from({ length: 12 }, (_, i) => i + 1) },
    { id: '2a_duzia', label: '2ª dúzia', numbers: Array.from({ length: 12 }, (_, i) => i + 13) },
    { id: '3a_duzia', label: '3ª dúzia', numbers: Array.from({ length: 12 }, (_, i) => i + 25) },
  ],
  coluna: [1, 2, 3].map((column) => ({ id: `coluna_${column}`, label: `${column}ª coluna`, numbers: Array.from({ length: 12 }, (_, i) => column + i * 3) })),
  paridade: [
    { id: 'impar', label: 'Ímpar', numbers: Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => n % 2 === 1) },
    { id: 'par', label: 'Par', numbers: Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => n % 2 === 0) },
  ],
  metade: [
    { id: 'baixo', label: 'Baixo · 1–18', numbers: Array.from({ length: 18 }, (_, i) => i + 1) },
    { id: 'alto', label: 'Alto · 19–36', numbers: Array.from({ length: 18 }, (_, i) => i + 19) },
  ],
  zero: [{ id: 'zero', label: 'Zero', numbers: [0] }],
  cor: [
    { id: 'vermelho', label: 'Vermelho', numbers: [...RED_NUMBERS] },
    { id: 'preto', label: 'Preto', numbers: Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => !RED_NUMBERS.has(n)) },
  ],
  numeros: [],
};
const HOUSES: { id: House; label: string }[] = [
  { id: 'apostaonline', label: 'ApostaOnline' },
  { id: '1win', label: '1win' },
  { id: 'betina', label: 'Betina.bet' },
];

import { OperaiLogin } from '@/components/roleta/OperaiLogin';

function isStrategyItem(value: unknown): value is StrategyItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as StrategyItem;
  return typeof item.key === 'string' && typeof item.label === 'string' && Array.isArray(item.numbers);
}

function safeStoredStrategy() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      betType?: BetType; choice?: string; numbers?: number[]; house?: House; readingMode?: ReadingMode; betTargetType?: BetTargetType;
      readingCount?: number; readingItems?: unknown[]; betItems?: unknown[];
    };
    const legacyItems = Array.isArray(stored.numbers)
      ? stored.numbers.filter((number) => Number.isInteger(number) && number >= 0 && number <= 36).slice(0, 18).map((number) => ({ key: `number:${number}`, label: `Número ${number}`, numbers: [number] }))
      : [];
    return {
      readingMode: ['repetition', 'absence', 'sequence'].includes(stored.readingMode ?? '') ? stored.readingMode as ReadingMode : 'repetition' as ReadingMode,
      readingCount: Number.isInteger(stored.readingCount) ? Math.min(99, Math.max(1, Number(stored.readingCount))) : 2,
      readingItems: Array.isArray(stored.readingItems) ? stored.readingItems.filter(isStrategyItem).slice(0, 30) : legacyItems,
      betItems: Array.isArray(stored.betItems) ? stored.betItems.filter(isStrategyItem).slice(0, 30) : [],
      betTargetType: stored.betTargetType === 'exact_numbers' || stored.betTargetType === 'mixed' ? stored.betTargetType : 'outside' as const,
      house: HOUSES.some((item) => item.id === stored.house) ? stored.house as House : 'apostaonline' as House,
    };
  } catch {
    return { readingMode: 'repetition' as ReadingMode, readingCount: 2, readingItems: [] as StrategyItem[], betItems: [] as StrategyItem[], betTargetType: 'outside' as const, house: 'apostaonline' as House };
  }
}

function safeSavedStrategies(): LegacySavedStrategy[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STRATEGIES_KEY) ?? '[]') as unknown;
    if (!Array.isArray(stored)) return [];
    return stored.filter((value): value is LegacySavedStrategy => {
      if (!value || typeof value !== 'object') return false;
      const strategy = value as Partial<LegacySavedStrategy>;
      return typeof strategy.id === 'string'
        && typeof strategy.name === 'string'
        && ['repetition', 'absence', 'sequence'].includes(strategy.readingMode ?? '')
        && Array.isArray(strategy.readingItems)
        && strategy.readingItems.every(isStrategyItem)
        && Array.isArray(strategy.betItems)
        && strategy.betItems.every(isStrategyItem)
        && HOUSES.some((item) => item.id === strategy.house)
        && Boolean(strategy.config && typeof strategy.config === 'object');
    }).slice(0, 30);
  } catch {
    return [];
  }
}

function tableAreaToItem(area: TableArea): StrategyItem {
  if (area.type === 'number') return { key: `number:${area.number}`, label: `Número ${area.number}`, numbers: [area.number] };
  const choice = CHOICES[area.betType].find((item) => item.id === area.choice);
  return { key: `choice:${area.choice}`, label: choice?.label ?? area.choice, numbers: choice?.numbers ?? [] };
}

const READING_MODES: { id: ReadingMode; label: string; detail: string; icon: typeof Repeat2 }[] = [
  { id: 'repetition', label: 'Repetição', detail: 'Ex.: vermelho aparece 3 vezes seguidas', icon: Repeat2 },
  { id: 'absence', label: 'Ausência', detail: 'Ex.: 1ª dúzia não aparece por 8 rodadas', icon: TimerReset },
  { id: 'sequence', label: 'Sequência', detail: 'Ex.: vermelho, preto e vermelho nesta ordem', icon: ListOrdered },
];

const TRIGGER_COPY: Record<ReadingMode, string> = {
  repetition: 'Ativada após repetições consecutivas.',
  absence: 'Ativada quando algo deixa de aparecer.',
  sequence: 'Ativada ao identificar uma ordem definida.',
};

function MoneyField({ label, value, onChange, step = 1, min = 0, max = 100000, disabled = false }: {
  label: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold text-muted-foreground">{label}</Label>
      <Input type="number" inputMode="decimal" min={min} max={max} step={step} value={Number.isFinite(value) ? value : min} disabled={disabled}
        onChange={(event) => onChange(Math.min(max, Math.max(min, Number(event.target.value) || 0)))}
        className="h-10 border-border bg-background/70 font-mono text-sm focus-visible:ring-primary/60" />
    </div>
  );
}

function ManagementStep({ config, setConfig, projected, balance, disabled = false, realMin = false }: {
  config: AutomatoConfig;
  setConfig: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void;
  projected: number;
  balance: number;
  disabled?: boolean;
  realMin?: boolean;
}) {
  const defaultZeroStake = Math.max(0.1, Math.round(config.stake * 0.1 * 100) / 100);
  const effectiveZeroStake = config.zero_stake && config.zero_stake > 0 ? config.zero_stake : defaultZeroStake;
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-70">
      <h2 className="font-display text-xl font-semibold">Gerenciamento da aposta</h2>
      <p className="mt-1 text-sm text-muted-foreground">Defina a ficha, os gales, os ciclos e os limites de parada.</p>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-base font-semibold">Entrada principal</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><MoneyField label="Valor da ficha" step={0.1} min={0.1} value={config.stake} onChange={(value) => setConfig('stake', value)} />{realMin && !(Number(config.stake) >= 0.5) && <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">A 1win só aceita apostas a partir de R$ 0,50. Aumente a ficha para salvar.</p>}</div>
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-base font-semibold">Gales</h3>
        <p className="mt-1 text-xs text-muted-foreground">Quantidade de novas tentativas após uma rodada perdida e o aumento aplicado à ficha.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <MoneyField label="Quantidade de gales" min={0} max={50} value={config.gale_count} onChange={(value) => setConfig('gale_count', Math.floor(value))} />
          <MoneyField label="Multiplicador dos gales" step={0.1} min={1} max={20} value={config.gale_multiplier} onChange={(value) => setConfig('gale_multiplier', value)} />
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-base font-semibold">Ciclos</h3>
        <p className="mt-1 text-xs text-muted-foreground">Após perder todos os gales, inicia um novo ciclo com a ficha multiplicada.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button type="button" variant="outline" className={cn('h-auto min-h-20 justify-start whitespace-normal p-3 text-left', config.cycle_scope !== 'global' && 'border-primary bg-primary/10 text-primary')} onClick={() => setConfig('cycle_scope', 'strategy')}><span><strong className="block">Por estratégia</strong><span className="mt-1 block text-xs font-normal text-muted-foreground">Cada estratégia continua sua própria sequência.</span></span></Button>
          <Button type="button" variant="outline" className={cn('h-auto min-h-20 justify-start whitespace-normal p-3 text-left', config.cycle_scope === 'global' && 'border-primary bg-primary/10 text-primary')} onClick={() => setConfig('cycle_scope', 'global')}><span><strong className="block">Global</strong><span className="mt-1 block text-xs font-normal text-muted-foreground">A próxima operação continua em outra estratégia.</span></span></Button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <MoneyField label="Quantidade de ciclos" min={0} max={50} value={config.cycle_count} onChange={(value) => setConfig('cycle_count', Math.floor(value))} />
          <MoneyField label="Multiplicador dos ciclos" step={0.1} min={1} max={20} value={config.cycle_multiplier} onChange={(value) => setConfig('cycle_multiplier', value)} />
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-base font-semibold">Limites de parada globais</h3>
        <p className="mt-1 text-xs text-muted-foreground">Stop Win e Stop Loss desligam o Bot inteiro e são configurados em Gestão global. Eles não pertencem a esta estratégia.</p>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <div className="flex items-center justify-between gap-3 bg-background/50 p-3">
          <div>
            <h3 className="font-display text-base font-semibold">Proteção no zero</h3>
            <p className="text-xs text-muted-foreground">Adiciona uma aposta no zero em toda entrada.</p>
          </div>
          <Switch disabled={disabled} checked={config.zero_protection} onCheckedChange={(value) => setConfig('zero_protection', value)} />
        </div>
        {config.zero_protection && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <MoneyField label="Ficha extra no zero" step={0.1} min={0.1} value={effectiveZeroStake} onChange={(value) => setConfig('zero_stake', value)} />
              <p className="mt-1.5 text-xs text-muted-foreground">Proteção zero: {formatBRL(effectiveZeroStake)} por entrada{config.zero_stake == null || config.zero_stake <= 0 ? ' · 10% da ficha' : ''}.</p>
            </div>
            <MoneyField label="Multiplicador do zero nos gales" step={0.1} min={1} max={20} value={config.zero_gale_multiplier} onChange={(value) => setConfig('zero_gale_multiplier', value)} />
            <MoneyField label="Multiplicador do zero nos ciclos" step={0.1} min={1} max={20} value={config.zero_cycle_multiplier} onChange={(value) => setConfig('zero_cycle_multiplier', value)} />
          </div>
        )}
      </section>

      <section className="mt-6 bg-primary/10 p-5">
        <p className="text-sm text-muted-foreground">Exposição total</p>
        <p className="mt-1 font-mono text-3xl font-semibold text-primary">{formatBRL(projected)}</p>
        <p className="mt-2 text-xs text-muted-foreground">Soma máxima das fichas da entrada, dos gales, dos ciclos e da proteção no zero.</p>
        {projected > balance * 0.05 && (
          <Alert variant="destructive" className="mt-4 border-amber-500/50 bg-amber-500/10 text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Atenção: sua exposição máxima ({formatBRL(projected)}) ultrapassa 5% da banca sugerida. Revise sua gestão para maior segurança.
            </AlertDescription>
          </Alert>
        )}
      </section>
    </fieldset>
  );
}


export default function RoletaAutomato({ variant = 'full' }: { variant?: 'full' | 'light' }) {
  const navigate = useNavigate();
  const initial = useMemo(safeStoredStrategy, []);
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [profileReady, setProfileReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authRetry, setAuthRetry] = useState(0);
  // Lead vindo do funil (ManyLead) chega em /light?ref=<id da corretora já verificado>.
  // Guarda em sessionStorage para sobreviver ao cadastro/OTP; só vale no acesso /light.
  const funnelRef = useMemo(() => {
    if (variant !== 'light') return '';
    const fromUrl = new URLSearchParams(window.location.search).get('ref');
    const clean = (fromUrl ?? '').replace(/\D/g, '').slice(0, 12);
    if (clean) { try { sessionStorage.setItem('operai_funnel_ref', clean); } catch { /* ignore */ } return clean; }
    try { return sessionStorage.getItem('operai_funnel_ref') ?? ''; } catch { return ''; }
  }, [variant]);
  const funnelIdPrompted = useRef(false);

  const { config, setConfig, busy, save: saveAutomatoConfig } = useAutomato(userId);
  const demoManagement = useDemoManagement(userId);
  const [readingMode, setReadingMode] = useState<ReadingMode>(initial.readingMode);
  const [readingCount, setReadingCount] = useState(initial.readingCount);
  // Lista de Horários: estratégia sem padrão, salva como repetição vazia (nunca confirma) e entra só pelos horários.
  const [timeListMode, setTimeListMode] = useState(false);
  const [timeEntries, setTimeEntries] = useState<TimeEntryDraft[]>([]);
  // Metadata of an automatically generated list (params, seed, sample) kept for reproduction.
  const autoListGenerationRef = useRef<AutoListGeneration | null>(null);
  const [readingItems, setReadingItems] = useState<StrategyItem[]>(initial.readingItems);
  const [betItems, setBetItems] = useState<StrategyItem[]>(initial.betItems);
  const [betTargetType, setBetTargetType] = useState<BetTargetType>(initial.betTargetType);
  const [generatorBetTargetType, setGeneratorBetTargetType] = useState<BetTargetType>('outside');
  const [house, setHouse] = useState<House>(initial.house);
  const [strategyName, setStrategyName] = useState('');
  const [strategyConfig, setStrategyConfig] = useState<AutomatoConfig>(DEFAULT_CONFIG);
  const [managementScope, setManagementScope] = useState<ManagementScope>('individual');
  const [mode, setMode] = useState<AutoMode>('demo');
  const advancedAllowed = useAdvancedBetsAllowed(userId, mode);
  const [demoBalance, setDemoBalance] = useState(1000);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [generatorTablesByMode, setGeneratorTablesByMode] = useState<Record<AutoMode, string[]>>({ demo: [], real: [] });
  const [activeStrategyId, setActiveStrategyId] = useState<string | null>(null);
  const [editingSource, setEditingSource] = useState<AutoStrategy | null>(null);
  const [tab, setTab] = useState<MainTab>(() => (new URLSearchParams(window.location.search).get('tab') === 'academy' ? 'academy' : 'overview'));
  const [step, setStep] = useState(1);
  const [selectedStrategyIds, setSelectedStrategyIds] = useState<Set<string>>(() => new Set());
  const [deletingStrategies, setDeletingStrategies] = useState(false);
  const [generatorPickerOpen, setGeneratorPickerOpen] = useState(false);
  const [lightAutomationScope, setLightAutomationScope] = useState<string | null>(null);
  const [generatorHighlighted, setGeneratorHighlighted] = useState(false);
  const [activationConfirmOpen, setActivationConfirmOpen] = useState(false);
  const [savingRealConfig, setSavingRealConfig] = useState(false);
  const [managementTargetId, setManagementTargetId] = useState('global');
  const [managementDraft, setManagementDraft] = useState<AutomatoConfig | null>(null);
  const generatorCardRef = useRef<HTMLElement | null>(null);
  const strategyFormScrollRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (tab === 'create') strategyFormScrollRef.current?.scrollTo({ top: 0 });
  }, [step, tab]);
  const { tables, isLoading: tablesLoading } = useRoletaTables(userId);
  const { strategies: savedStrategies, activity: strategyActivity, loading: strategiesLoading, reload: reloadStrategies, saveStrategy: saveCloudStrategy, removeStrategy, removeStrategies, setActive, setReady, useInReal } = useAutoStrategies(userId, mode);
  const autoBot = useAutoBot(userId, mode);
  const [masanielloActive, setMasanielloActive] = useState(false);
  const loadMasanielloActive = useCallback(async () => {
    if (!userId) { setMasanielloActive(false); return; }
    const { data } = await supabase.from('iautobet_masaniello_global_plans').select('enabled').eq('user_id', userId).eq('mode', mode).maybeSingle();
    setMasanielloActive(Boolean((data as { enabled?: boolean } | null)?.enabled));
  }, [userId, mode]);
  useEffect(() => { void loadMasanielloActive(); }, [loadMasanielloActive, tab]);
  const otherBot = useAutoBot(userId, mode === 'demo' ? 'real' : 'demo');
  const demoReport = useDemoReport(userId);
  const realReport = useRealReport(userId, mode === 'real', savedStrategies);
  const tutorial = useTutorialHistory(userId, mode);
  const [historyView, setHistoryView] = useState<'live' | 'tutorial'>('live');
  const showingTutorial = historyView === 'tutorial' && Boolean(tutorial);
  const tutorialToday = useMemo(() => tutorial?.operations.filter((operation) => new Date(operation.startedAt).toDateString() === new Date().toDateString()) ?? [], [tutorial]);
  const tutorialScoreboard = useMemo(() => operationScoreboard(tutorialToday), [tutorialToday]);
  const tutorialChart = tutorial ? <AutomatoBalanceChart userId={userId ?? null} mode={mode} operations={tutorial.operations} initialBalance={tutorial.starting_balance} operationLimit={0} onOperationLimitChange={() => {}} tutorialSessions={tutorial.sessions} /> : null;
  const [realAccount, setRealAccount] = useState<{ balance: number | null; balanceConfirmedAt: string | null } | null>(null);
  const { generators, entryKinds: generatorEntryKinds, loading: generatorsLoading, scopeLoaded: generatorScopeLoaded, busy: generatorBusy, enableForTables, pauseAll, syncEntryKinds, reload: reloadGenerators } = useAutoStrategyGenerators(userId, mode);
  const setGeneratorEntryKinds = (k: EntryKind[]) => { void syncEntryKinds(k).then(ok => { if (!ok) toast.error('Não foi possível salvar os tipos neste modo.'); }); };
  const [hackingVisible, setHackingVisible] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const guidedSetupSeenKey = (id: string) => `operai.guidedSetup.seen.${id}`;
  const closeGuide = () => { setGuideOpen(false); if (userId) localStorage.setItem(guidedSetupSeenKey(userId), '1'); };
  // Primeiro contato do lead com o sistema: abre a configuração guiada sozinha
  // assim que a conta loga sem nenhuma estratégia salva, uma única vez por conta.
  useEffect(() => {
    if (!userId || !profileReady || strategiesLoading) return;
    // Lead vindo do funil (tem ?ref): não abre a configuração guiada automática —
    // o onboarding dele é o fluxo próprio (conectar corretora → demo). Evita a
    // fricção de dois modais em sequência logo na entrada.
    if (funnelRef) { localStorage.setItem(guidedSetupSeenKey(userId), '1'); return; }
    if (localStorage.getItem(guidedSetupSeenKey(userId))) return;
    if (savedStrategies.length > 0) { localStorage.setItem(guidedSetupSeenKey(userId), '1'); return; }
    setGuideOpen(true);
  }, [userId, profileReady, strategiesLoading, savedStrategies.length, funnelRef]);
  const [needsProfile, setNeedsProfile] = useState<{ id: string; email: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    const validationTimer = window.setTimeout(() => {
      if (active) {
        setAuthError('A confirmação do acesso está demorando. Seus dados estão preservados.');
        setProfileReady(true);
      }
    }, 8_000);
    const syncProfile = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> }) => {
      const { data: existing } = await supabase.from('autoroleta_profiles').select('user_id, name, phone').eq('user_id', user.id).maybeSingle();
      if (existing && (existing.name || '').trim().length >= 2 && (existing.phone || '').replace(/\D/g, '').length >= 10) {
        if (active) { setNeedsProfile(null); setProfileReady(true); }
        return;
      }
      const name = typeof user.user_metadata?.name === 'string' ? user.user_metadata.name.trim() : '';
      const phone = typeof user.user_metadata?.phone === 'string' ? user.user_metadata.phone.replace(/\D/g, '') : '';
      if (name.length < 2 || phone.length < 10) {
        if (active) { setNeedsProfile({ id: user.id, email: user.email ?? null }); setProfileReady(true); }
        return;
      }
      const email = typeof user.user_metadata?.email === 'string' ? user.user_metadata.email.trim().toLowerCase() : '';
      const { error: profileError } = await supabase.from('autoroleta_profiles').upsert({ user_id: user.id, name: name.slice(0, 100), phone: phone.slice(0, 15), email: email || null }, { onConflict: 'user_id' });
      if (active) setProfileReady(!profileError);
      if (profileError) toast.error(profileError.code === '23505' ? 'Este telefone já está vinculado a outra conta.' : 'Não foi possível concluir seu cadastro.');
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session?.user) setUserId(data.session.user.id);
    });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      window.clearTimeout(validationTimer);
      if (error) {
        if (isDefinitiveAuthError(error)) { setAuthError(null); setUserId(null); setProfileReady(false); void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined); return; }
        setAuthError('Não foi possível confirmar sua sessão agora. Seus dados estão preservados.');
        setProfileReady(true);
        return;
      }
      setAuthError(null);
      setUserId(data.user?.id ?? null);
      if (data.user) void syncProfile(data.user);
    }).catch(() => {
      window.clearTimeout(validationTimer);
      if (active) {
        setAuthError('Não foi possível confirmar sua sessão agora. Seus dados estão preservados.');
        setProfileReady(true);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setUserId(session?.user.id ?? null);
        if (!session?.user) setProfileReady(false);
      }
      if (session?.user) window.setTimeout(() => void syncProfile(session.user), 0);
    });
    return () => {
      active = false;
      window.clearTimeout(validationTimer);
      subscription.unsubscribe();
    };
  }, [authRetry]);
  // Lead do funil: assim que ele cria a conta / faz login no OperAI (userId confirmado),
  // avisa o ManyLead para enviar os parabéns pelo bot do funil. NÃO depende de conectar a
  // corretora — o modo demo já funciona sem isso. Dispara uma vez por acesso; o ManyLead
  // é idempotente (operai_congrats_at), então um login repetido não reenvia.
  const funnelCongratsSent = useRef(false);
  useEffect(() => {
    if (funnelCongratsSent.current) return;
    if (typeof userId !== 'string' || !userId) return;
    funnelCongratsSent.current = true;
    void emitFunnelEvent('acessou');
  }, [userId]);
  // Marco do funil: quando o teste (demo) bate o stop win, avisa o ManyLead para
  // parabenizar o lead e empurrar o real. Uma vez por sessão; libera ao religar o bot.
  const demoMetaSent = useRef(false);
  useEffect(() => {
    if (mode !== 'demo') return;
    if (autoBot.enabled) { demoMetaSent.current = false; return; }
    if (!demoMetaSent.current && autoBot.session?.stopReason === 'stop_win') {
      demoMetaSent.current = true;
      void emitFunnelEvent('demo_meta_batida');
    }
  }, [mode, autoBot.enabled, autoBot.session?.stopReason]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ readingMode, readingCount, readingItems, betItems, betTargetType, house }));
  }, [readingMode, readingCount, readingItems, betItems, betTargetType, house]);
  useEffect(() => {
    setSelectedStrategyIds(new Set());
  }, [mode, tab]);
  useEffect(() => {
    // Não sincronizar enquanto um picker OU a configuração guiada está aberta:
    // nesses fluxos o usuário monta a seleção de mesas na mão, e sobrescrevê-la
    // com "apenas os geradores já ligados" zera a escolha no render seguinte
    // (usuário novo não tem gerador ligado), impedindo selecionar as roletas.
    if (!userId || generatorsLoading || generatorPickerOpen || guideOpen) return;
    const selected = generators.filter((generator) => generator.enabled).map((generator) => generator.tableName);
    setGeneratorTablesByMode((current) => ({ ...current, [mode]: [...new Set(selected)] }));
  }, [generatorPickerOpen, guideOpen, generators, generatorsLoading, mode, userId]);
  useEffect(() => {
    if (!userId || strategiesLoading || savedStrategies.length > 0) return;
    const legacy = safeSavedStrategies();
    if (!legacy.length) return;
    void Promise.all(legacy.map((strategy) => saveCloudStrategy({
      name: strategy.name, mode: 'demo', readingMode: strategy.readingMode,
      readingCount: strategy.readingCount, readingItems: strategy.readingItems,
      betItems: strategy.betItems, betTargetType: strategy.betTargetType ?? 'exact_numbers', tableNames: [], house: strategy.house,
       config: { ...strategy.config, auto_enabled: false }, managementScope: 'individual', initialBalance: 1000, active: false,
    }))).then(() => localStorage.removeItem(STRATEGIES_KEY));
  }, [savedStrategies.length, saveCloudStrategy, strategiesLoading, userId]);

  const globalConfig = mode === 'demo' ? demoManagement.config : config;
  // Forma funcional: evita perder uma mudança quando dois campos são alterados no mesmo
  // ciclo de evento (ex.: ligar "parcelas iguais" desabilita e tira o foco de "Meta de
  // lucro por ciclo", cujo blur dispara outro onChange — com `{ ...config, ... }` capturado
  // no fechamento do render, essa segunda chamada via a versão antiga de `config` e apagava
  // a primeira mudança).
  const setGlobalConfigValue = <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => {
    if (mode === 'demo') demoManagement.setConfig((current) => ({ ...current, [key]: value }));
    else setConfig((current) => ({ ...current, [key]: value }));
  };
  const setStrategyConfigValue = <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => setStrategyConfig((current) => ({ ...current, [key]: value }));
  const editingTarget = step === 1 ? 'reading' : 'bet';
  const selectedKeys = useMemo(() => new Set((editingTarget === 'reading' ? readingItems : betItems).map((item) => item.key)), [betItems, editingTarget, readingItems]);
  const readingLabel = readingMode === 'repetition' ? `Repetir ${readingCount}x` : readingMode === 'absence' ? `Ausente por ${readingCount} rodadas` : 'Sequência exata';
  const calculateProjected = (management: AutomatoConfig) => {
    const roundChip = (value: number) => Math.round(Math.max(0.1, Math.ceil((value - 1e-9) / 0.1) * 0.1) * 100) / 100;
    const progression = (stake: number, galeMultiplier: number, cycleMultiplier: number) => {
      let total = 0;
      let cycleBase = roundChip(stake);
      for (let cycle = 0; cycle <= management.cycle_count; cycle += 1) {
        let lastChip = cycleBase;
        total += lastChip;
        for (let gale = 1; gale <= management.gale_count; gale += 1) {
          lastChip = roundChip(cycleBase * Math.pow(galeMultiplier, gale));
          total += lastChip;
        }
        cycleBase = roundChip(lastChip * cycleMultiplier);
      }
      return total;
    };
    const separateZero = management.zero_protection;
    // Each item counts its chips (Race overlaps can stack 2+ chips on one number).
    const chipsOf = (items: StrategyItem[]) => items.reduce((sum, item) => sum + itemChips(item), 0);
    const mainUnits = chipsOf(separateZero ? betItems.filter((item) => item.key !== 'number:0' && item.key !== 'choice:zero') : betItems);
    const mainExposure = progression(management.stake, management.gale_multiplier, management.cycle_multiplier) * mainUnits;
    const defaultZeroStake = Math.max(0.1, Math.round(management.stake * 0.1 * 100) / 100);
    const zeroExposure = separateZero ? progression(management.zero_stake && management.zero_stake > 0 ? management.zero_stake : defaultZeroStake, management.zero_gale_multiplier, management.zero_cycle_multiplier) : 0;
    return mainExposure + zeroExposure;
  };
  const effectiveStrategyConfig = managementScope === 'global' ? globalConfig : strategyConfig;
  const projected = useMemo(() => calculateProjected(effectiveStrategyConfig), [betItems, effectiveStrategyConfig]);
  const automaticStrategies = savedStrategies.filter((strategy) => strategy.origin === 'automatic');
  const automaticEnabled = generators.some((generator) => generator.enabled);
  const generatorTables = generatorTablesByMode[mode];
  const setGeneratorTables = (names: string[]) => {
    const selected = [...new Set(names)];
    setGeneratorTablesByMode((current) => ({ ...current, [mode]: selected }));
  };
  const readyStrategies = savedStrategies.filter((strategy) => strategy.ready && strategy.lifecycle === 'active' && (strategy.origin === 'manual' || autoBot.automaticStrategiesEnabled === true));
  const analyzingStrategies = readyStrategies.filter((strategy) => strategy.active);
  // Lista de gerenciamento do /light: mostra toda estratégia viva (pronta ou não),
  // pra permitir ativar/desativar individualmente — diferente de readyStrategies,
  // que só mostra quem já está pronta e por isso esconderia quem foi desativada.
  const manageableStrategies = savedStrategies.filter((strategy) => strategy.lifecycle === 'active');
  const realSessionOperations = realReport.financialOperations.filter((operation) => autoBot.session?.startedAt && Date.parse(operation.startedAt) >= Date.parse(autoBot.session.startedAt));
   const modeProfit = mode === 'demo' ? demoReport.wallet.sessionProfit : realSessionOperations.reduce((sum, operation) => sum + operation.profit, 0);
  // Saldo real após a última operação consolidada da sessão (balance_after do
  // fechamento). Não oscila na entrada porque a operação aberta ainda não está
  // nesta lista — só entra quando fecha como win/loss.
  const lastSettledRealBalance = realSessionOperations.length
    ? realSessionOperations.reduce((a, b) => (Date.parse(b.startedAt) >= Date.parse(a.startedAt) ? b : a)).balance
    : null;
   const modeBalance = mode === 'demo'
    ? demoReport.wallet.currentBalance
    : realDisplayBalance({ userId, hasActiveSession: Boolean(autoBot.session?.startedAt), lastSettledBalance: lastSettledRealBalance, sessionBaseBalance: autoBot.session?.startingBalance ?? null, liveBalance: realAccount?.balance });
  const liveTables = tables.filter((table) => table.catalog_supported && !isBacBoIdentity(table.external_id) && table.status !== 'offline' && Boolean(table.gateway_roulette && table.real_handshake_confirmed_at) && isFreshVerification(table.feed_confirmed_at));
  const monitoringTables = new Set(liveTables.filter((table) => Boolean(table.gateway_roulette && table.real_handshake_confirmed_at && Date.parse(table.real_handshake_confirmed_at) >= Date.now() - 7 * 86400_000)).flatMap((table) => [table.roleta, table.external_id].filter((name): name is string => Boolean(name))));
  const monitoringStrategies = analyzingStrategies.filter((strategy) => strategy.tableNames.some((name) => monitoringTables.has(name)));
  const overallRunning = autoBot.enabled;
  const demoFeedEvents = useMemo(() => strategyActivity.map((item) => ({
    ...item,
    strategy_name: savedStrategies.find((strategy) => strategy.id === item.strategy_id)?.name ?? 'Estratégia ativa',
    bet_label: (() => {
      const strategy = savedStrategies.find((entry) => entry.id === item.strategy_id);
      if (!strategy) return null;
       return betSummaryLabel(strategy.betItems, strategy.betTargetType);
    })(),
    bet_target_type: savedStrategies.find((entry) => entry.id === item.strategy_id)?.betTargetType ?? 'exact_numbers',
  })), [savedStrategies, strategyActivity]);
  const liveDemoOperations = useMemo(() => groupAutomatoOperations(demoFeedEvents), [demoFeedEvents]);
  const visibleOperations = useMemo(() => {
     if (mode === 'real') return realReport.operations;
    const liveIds = new Set(liveDemoOperations.map((operation) => operation.id));
    return [...liveDemoOperations, ...demoReport.operations.filter((operation) => !liveIds.has(operation.id))];
   }, [demoReport.operations, liveDemoOperations, mode, realReport.operations]);
  const openOperation = (mode === 'demo' ? liveDemoOperations : visibleOperations)
    .find((operation) => operation.status === 'running' || operation.status === 'pending') ?? null;
  const connectionState = deriveRobotConnection();
  const generatorState = deriveGeneratorState(generators);
  const botState = deriveBotState({ mode, enabled: autoBot.enabled, readyCount: readyStrategies.length, activeCount: strategiesLoading ? undefined : analyzingStrategies.length, monitoringCount: tablesLoading ? undefined : monitoringStrategies.length, openOperation, realAccess: true, connection: connectionState, error: autoBot.error, limitPaused: Boolean(autoBot.session?.stopReason && !autoBot.enabled), limitReason: autoBot.session?.stopReason, automaticStrategiesEnabled: autoBot.automaticStrategiesEnabled, automaticReadyCount: savedStrategies.filter((strategy) => strategy.origin === 'automatic' && strategy.ready && strategy.lifecycle === 'active').length });

  const selectTableArea = (area: TableArea) => {
    const item = step === 2 && area.type === 'choice' && area.betType === 'zero'
      ? { key: 'number:0', label: 'Número 0', numbers: [0] }
      : tableAreaToItem(area);
    if (step === 1) {
      setReadingItems((current) => readingMode === 'sequence'
        ? current.length < 30 ? [...current, item] : current
        : current.some((entry) => entry.key === item.key) ? current.filter((entry) => entry.key !== item.key) : [...current, item]);
      return;
    }
    if (!isCompatibleBetItem(item, betTargetType)) return;
    setBetItems((current) => current.some((entry) => entry.key === item.key) ? current.filter((entry) => entry.key !== item.key) : [...current, item]);
  };
  const changeBetTargetType = (next: BetTargetType) => {
    if (next === betTargetType) return;
    const compatible = filterBetItems(betItems, next);
    if (betItems.length > 0 && compatible.length !== betItems.length && !window.confirm('Trocar o tipo removerá as entradas já escolhidas. Continuar?')) return;
    setBetItems(compatible);
    setBetTargetType(next);
  };
  const storeCurrentStrategy = async () => {
    const source = editingSource?.id === activeStrategyId ? editingSource : null;
    const name = strategyName.trim() || source?.name.trim() || '';
    const patternToSave = timeListMode ? [] : readingItems.length > 0 ? readingItems : source?.readingItems ?? [];
    const betsToSave = betItems.length > 0 ? betItems : source?.betItems ?? [];
    const tablesToSave = selectedTables.length > 0 ? selectedTables : source?.tableNames ?? [];
    if (!name) { toast.error('Dê um nome para sua estratégia.'); return null; }
    if (!timeListMode && patternToSave.length === 0) { toast.error('Monte o padrão que o sistema deve reconhecer.'); return null; }
    if (timeListMode && normalizeTimeEntries(timeEntries).length === 0) { toast.error('Adicione pelo menos um horário.'); return null; }
    if (betsToSave.length === 0) { toast.error('Escolha onde o sistema deve apostar.'); return null; }
    if (tablesToSave.length === 0) { toast.error('Escolha pelo menos uma roleta.'); return null; }
    if (mode === 'demo' && demoBalance <= 0) { toast.error('Informe uma banca virtual maior que zero.'); return null; }
    const result = await saveCloudStrategy({
      id: activeStrategyId ?? undefined, name: name.slice(0, 60), mode, readingMode: timeListMode ? 'repetition' : readingMode, readingCount,
       readingItems: patternToSave, betItems: betsToSave, betTargetType, tableNames: tablesToSave, house, managementScope,
        config: { ...(managementScope === 'global' ? globalConfig : strategyConfig), max_per_round: 0, auto_enabled: false },
      // Saving never stops a running strategy; only the on/off button does.
      initialBalance: demoBalance, active: source?.active ?? false,
    });
    if (!result.ok) { toast.error(result.message); return null; }
    setActiveStrategyId(result.id);
    if (timeListMode && result.id) {
      const { error } = await supabase.rpc('save_iautobet_time_entries', { p_strategy_id: result.id, p_entries: normalizeTimeEntries(timeEntries) as unknown as Json });
      if (error) { toast.error(`Estratégia salva, mas os horários não: ${error.message}`); return null; }
      const generation = autoListGenerationRef.current;
      if (generation) {
        // Audit record only; never activates anything. Requires proposal 0198 (not applied yet) — ignored if absent.
        const { error: genError } = await (supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ error: { code?: string; message: string } | null }>)('save_iautobet_time_list_generation', { p_strategy_id: result.id, p_generation: generation as unknown as Json });
        if (!genError || genError.code === 'PGRST202') autoListGenerationRef.current = null;
      }
    }
    return result.id;
  };
  const savingStrategyRef = useRef(false);
  const saveStrategy = async () => {
    if (savingStrategyRef.current) return;
    if (mode === 'real' && !(Number(effectiveStrategyConfig.stake) >= 0.5)) { toast.error('A 1win só aceita apostas a partir de R$ 0,50. Aumente a ficha para salvar.'); return; }
    savingStrategyRef.current = true;
    let id: string | null | undefined;
    try { id = await storeCurrentStrategy(); } finally { savingStrategyRef.current = false; }
    if (!id) return;
    const wasRunning = editingSource?.id === id && editingSource.active;
    toast.success(wasRunning ? 'Estratégia salva e mantida em execução.' : 'Estratégia salva. Ative-a quando quiser que ela opere.');
    setTab('strategies');
  };
  const loadStrategy = (strategy: AutoStrategy) => {
    setEditingSource(strategy);
    setActiveStrategyId(strategy.id); setStrategyName(strategy.name); setReadingMode(strategy.readingMode);
    setReadingCount(strategy.readingCount); setReadingItems(strategy.readingItems); setBetItems(strategy.betItems);
    const isTimeList = strategy.readingItems.length === 0;
    setTimeListMode(isTimeList); setTimeEntries([]);
    if (isTimeList) void supabase.from('iautobet_strategy_time_entries').select('entry_time,repeat_daily,enabled,run_date,bet_items,table_name').eq('strategy_id', strategy.id).order('entry_time')
      .then(({ data }) => setTimeEntries((data ?? []).map((row) => ({ time: String(row.entry_time).slice(0, 8), repeat_daily: row.repeat_daily, enabled: row.enabled, date: row.run_date, bet_items: Array.isArray(row.bet_items) ? row.bet_items as TimeEntryDraft['bet_items'] : null, table_name: row.table_name ?? null }))));
    setBetTargetType(strategy.betTargetType);
    if (HOUSES.some((item) => item.id === strategy.house)) setHouse(strategy.house as House);
    setMode(strategy.mode); setSelectedTables(strategy.tableNames); setDemoBalance(strategy.initialBalance);
    setManagementScope(strategy.managementScope); setStrategyConfig({ ...strategy.config, max_per_round: 0, auto_enabled: false }); setStep(1); setTab('create');
  };
  const editStrategy = async (strategy: AutoStrategy) => {
    if (strategy.origin === 'automatic') {
      toast('Modelos da IA não expõem o padrão. Você pode ativar, pausar ou excluir este modelo.');
      return;
    }
    loadStrategy(strategy);
  };
  const newStrategy = () => {
    setEditingSource(null);
    setActiveStrategyId(null); setStrategyName(''); setReadingMode('repetition'); setReadingCount(2); setTimeListMode(false); setTimeEntries([]);
    setReadingItems([]); setBetItems([]); setBetTargetType('outside'); setSelectedTables([]); setStrategyConfig({ ...globalConfig, auto_enabled: false }); setManagementScope('global'); setStep(1); setTab('create');
  };
  const deleteStrategy = async (strategy: AutoStrategy) => {
    const kind = strategy.origin === 'automatic' ? 'automática' : 'própria';
    const runningWarning = strategy.active ? ' Ela está rodando e será parada.' : '';
    if (!window.confirm(`Excluir a estratégia ${kind} “${strategy.name}”?${runningWarning} Esta ação não pode ser desfeita.`)) return;
    const removed = await removeStrategy(strategy.id);
    if (removed === 'open_bet') { toast.error('Aguarde o resultado da aposta em andamento para excluir esta estratégia.'); return; }
    if (!removed) { toast.error('Não foi possível excluir a estratégia.'); return; }
    setSelectedStrategyIds((current) => {
      const next = new Set(current);
      next.delete(strategy.id);
      return next;
    });
    if (activeStrategyId === strategy.id) newStrategy();
    toast.success('Estratégia excluída.');
  };
  const toggleStrategySelection = (id: string, selected: boolean) => {
    setSelectedStrategyIds((current) => {
      const next = new Set(current);
      if (selected) next.add(id); else next.delete(id);
      return next;
    });
  };
  const deleteSelectedStrategies = async () => {
    const selected = savedStrategies.filter((strategy) => selectedStrategyIds.has(strategy.id));
    if (selected.length === 0) return;
    const runningCount = selected.filter((strategy) => strategy.active).length;
    const runningWarning = runningCount > 0 ? ` ${runningCount} ${runningCount === 1 ? 'está rodando e será parada' : 'estão rodando e serão paradas'}.` : '';
    if (!window.confirm(`Excluir ${selected.length} ${selected.length === 1 ? 'estratégia selecionada' : 'estratégias selecionadas'}?${runningWarning} Esta ação não pode ser desfeita.`)) return;
    setDeletingStrategies(true);
    const removed = await removeStrategies(selected.map((strategy) => strategy.id));
    setDeletingStrategies(false);
    if (removed === 'open_bet') { toast.error('Uma das estratégias tem aposta em andamento. Aguarde o resultado para excluir.'); return; }
    if (!removed) { toast.error('Não foi possível excluir as estratégias selecionadas.'); return; }
    if (activeStrategyId && selectedStrategyIds.has(activeStrategyId)) newStrategy();
    setSelectedStrategyIds(new Set());
    toast.success(`${selected.length} ${selected.length === 1 ? 'estratégia excluída' : 'estratégias excluídas'}.`);
  };
  const toggleReady = (id: string, ready: boolean) => void setReady(id, ready);
  // Entry-kind enforcement runs server-side (generator swaps idle strategies of unchosen kinds).
  const toggleAutomaticStrategies = async (enabled: boolean) => {
    const result = await autoBot.setAutomaticStrategiesEnabled(enabled);
    if (!result.ok) { toast.error(result.message); return; }
    await reloadStrategies();
    toast.success(enabled ? 'Estratégias automáticas ativadas.' : 'Estratégias automáticas desativadas. As manuais continuam disponíveis.');
  };
  const [oneWinRequiredOpen, setOneWinRequiredOpen] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [oneWinConnected, setOneWinConnected] = useState<boolean | null>(null);
  // Dentro da configuração guiada, assim que a conexão é confirmada o modal
  // fecha sozinho e volta para o guia — sem esse fechamento manual em outros fluxos.
  useEffect(() => { if (guideOpen && connectionOpen && oneWinConnected === true) setConnectionOpen(false); }, [guideOpen, connectionOpen, oneWinConnected]);
  const [idIntegrated, setIdIntegrated] = useState<boolean | null>(null);
  const [idModalOpen, setIdModalOpen] = useState(false);
  const pendingIdAction = useRef<(() => void) | null>(null);
  useEffect(() => { if (!userId) return; void supabase.rpc('operai_requires_1win_id', { p_user: userId }).then(({ data, error }) => { if (!error) setIdIntegrated(!data); }); }, [userId]);
  const idVerifiedRow = useOnewinIdVerified();
  // Lead do funil: o ID da corretora já foi validado na base pelo funil. Depois do
  // cadastro/login, integra em silêncio e libera o acesso; se falhar, abre o modal como
  // fallback. Só em /light e só uma vez por sessão.
  useEffect(() => {
    if (variant !== 'light' || !funnelRef || !userId) return;
    if (idIntegrated !== false || idVerifiedRow === true) return;
    if (funnelIdPrompted.current) return;
    funnelIdPrompted.current = true;
    void (async () => {
      // O ID já foi validado na base pelo funil; a verificação aqui pode falhar
      // por instabilidade momentânea. Tenta algumas vezes antes de cair no modal
      // manual, para não barrar o lead por um erro transitório.
      const attempt = async () => {
        const { data, error } = await supabase.functions.invoke('operai-1win-verify-id', { body: { onewinId: funnelRef } });
        return !error && (data as { found?: boolean } | null)?.found === true;
      };
      const delays = [0, 1500, 3000, 5000];
      for (let i = 0; i < delays.length; i++) {
        if (delays[i]) await new Promise(resolve => setTimeout(resolve, delays[i]));
        if (await attempt()) {
          markOnewinIdVerified(userId);
          setIdIntegrated(true);
          // Provisiona a conta igual às contas influencer (Real Simulado + roteiro),
          // em background, para o lead operar com o sistema resolvendo o resultado.
          void supabase.functions.invoke('operai-provision-funnel-demo', { body: {} }).then(() => { void reloadStrategies(); }).catch(() => {});
          void emitFunnelEvent('corretora_conectada');
          toast.success('Pronto! Sua conta foi confirmada e sua demonstração está liberada.');
          return;
        }
      }
      setIdModalOpen(true);
    })();
  }, [variant, funnelRef, userId, idIntegrated, idVerifiedRow, reloadStrategies]);
  const hasActiveLicense = useHasActiveLicense(userId);
  const myPlanSlug = useMyPlanSlug(userId);
  const [plansOpen, setPlansOpen] = useState(false);
  // Gate de conversão (fonte única de permissões A/B/C/D). O dono usa upgradeGate.guard(...)
  // e os componentes filhos usam useUpgradeGate() via o provider.
  const { api: upgradeGate, modal: upgradeGateModal } = useUpgradeGateController(userId, () => setPlansOpen(true));
  // Lead do funil: opera em Real Simulado (resultado forçado) apresentado como "Demo".
  const { isFunnelLead, demoExhausted, funnelConverted, refresh: refreshFunnelDemo } = useFunnelDemo(userId);
  // Fonte única de permissões (A/B/C/D). Tier A = demo liberado, real bloqueado (CTA).
  const { ent } = useEntitlements(userId);
  const canReal = Boolean(ent?.caps?.mode_real); // A: false; B/C/D: true
  const [conversionOpen, setConversionOpen] = useState(false);
  // Fluxo único: todo usuário novo (tier A) com a corretora integrada entra no MESMO
  // demo forçado — não só o lead que chega por /light?ref=. Provisiona uma vez.
  const universalDemoPrompted = useRef(false);
  useEffect(() => {
    if (!userId || !ent || ent.tier !== 'A') return;
    if (isFunnelLead !== false) return;     // já é lead (provisionado) ou ainda carregando
    if (universalDemoPrompted.current) return;
    universalDemoPrompted.current = true;
    // Provisiona o demo forçado (estratégias de dúzias repetição 2x prontas) para
    // TODO tier A no primeiro acesso — sem depender da integração da corretora, que
    // antes travava o lead na tela de "Criar estratégia". RPC no banco (sem edge).
    void supabase.rpc('provision_tier_a_demo')
      .then(() => { void refreshFunnelDemo(); void reloadStrategies(); },
        () => { universalDemoPrompted.current = false; });
  }, [userId, ent, isFunnelLead, refreshFunnelDemo, reloadStrategies]);
  // Sem licença ativa: a IA só pode gerar padrões de 2 dúzias / 2 colunas (plano
  // gratuito). Dentro da configuração guiada isso vale para todo mundo, sem
  // exibir a escolha — foco em simplicidade no primeiro contato. Força a
  // configuração sempre que ela sair desse conjunto nesses dois casos.
  useEffect(() => {
    if (!userId || !generatorScopeLoaded || (hasActiveLicense !== false && !guideOpen) || generatorsLoading) return;
    if (variant === 'light' && !guideOpen) {
      if (!generators.length || (generatorEntryKinds.length && generatorEntryKinds.every((kind) => FREE_ENTRY_KINDS.includes(kind)))) return;
    }
    const locked = [...FREE_ENTRY_KINDS].sort().join(',');
    if ([...generatorEntryKinds].sort().join(',') !== locked) setGeneratorEntryKinds(FREE_ENTRY_KINDS);
  }, [userId, generatorScopeLoaded, hasActiveLicense, guideOpen, generatorsLoading, generatorEntryKinds, generators.length, variant]); // eslint-disable-line react-hooks/exhaustive-deps
  // No /light, Comunidade entra no menu principal e Videoaulas continua em Mais.
  const lightRestrictedSections = useMemo<AutoRoletaSection[]>(
    () => (variant === 'light' ? ['masaniello', 'entry', 'academy'] : ['connection', 'settings']),
    [variant],
  );
  const lightForcedBackTabs = useMemo<AutoRoletaSection[]>(
    () => (variant === 'light' ? ['masaniello', 'entry'] : ['connection', 'settings']),
    [variant],
  );
  useEffect(() => {
    if (lightForcedBackTabs.includes(tab as AutoRoletaSection)) setTab('overview');
  }, [lightForcedBackTabs, tab]);
  // Modo Real exige conta 1win confirmada na nossa base; quem já tinha conta
  // conectada antes dessa exigência (oneWinConnected) fica isento.
  const requireIdIntegration = (action: () => void) => {
    if (mode !== 'real') return true;
    // Real exige o ID da 1win VINCULADO — não basta a conta estar conectada (esse era o
    // furo: conta ligada sem ID passava). Sem ID confirmado, abre o modal para informar o
    // ID (verifica no onewinhub; se não estiver na base, orienta criar a conta pelo link).
    if (idIntegrated === false && idVerifiedRow !== true) {
      pendingIdAction.current = action;
      setIdModalOpen(true);
      return false;
    }
    return true;
  };
  // Ativação do Real. Para o lead do funil sem licença, o Real exige R$50 de
  // depósito na corretora — se não tiver, abre o popup de conversão.
  const handleRealActivate = async () => {
    // Tier A (sem depósito/licença): ativar o real abre a conversão (R$50). Vale para todos,
    // em qualquer rota — não só o lead do funil /light.
    if (!canReal) { setConversionOpen(true); return; }
    if (!requireIdIntegration(() => void handleRealActivate())) return;
    const result = await autoBot.setBotEnabled(true);
    if (result.ok) toast.success('Sistema Real ligado.'); else toast.error(result.message);
  };
  // Popup de conversão: confere o depósito no onewinhub e, se ≥R$50, liga o Real.
  const handleConfirmDeposit = async (): Promise<DepositCheckResult> => {
    const { data, error } = await supabase.functions.invoke('operai-funnel-grant-trial', { body: {} });
    if (error) return { ok: false, reason: 'error' };
    const res = (data ?? {}) as { ok?: boolean; reason?: string; total?: number; minimo?: number };
    if (res.ok) {
      setConversionOpen(false);
      await refreshFunnelDemo();
      switchMode('real');
      toast.success('Depósito confirmado! Seus 7 dias de acesso estão liberados — demo e real ativos. 🎉');
      return { ok: true };
    }
    return {
      ok: false,
      reason: (res.reason as DepositCheckResult['reason']) || 'error',
      total: Number(res.total || 0),
      minimo: Number(res.minimo || 50),
    };
  };
  const openConnectionGated = () => setConnectionOpen(true);
  const [demoAccessOpen, setDemoAccessOpen] = useState(false);
  const switchMode = (nextMode: AutoMode) => {
    setManagementTargetId('global'); setManagementDraft(null); setRealAccount(null); setHistoryView('live'); setMode(nextMode);
  };
  // Fluxo único (A/B/C/D): o demo é liberado para todos; o tier A começa no demo e
  // o real continua visível como CTA (nunca esconder). Nada força o usuário ao real.

  const realBotEnabled = mode === 'real' ? autoBot.enabled : otherBot.enabled;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const check = () => void supabase.functions.invoke('iautobet-native-connect', { body: { action: 'status' } }).then(({ data, error }) => { if (alive && !error && data && !data.error) setOneWinConnected(Boolean(data.connected)); });
    check();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') check(); }, 30_000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [userId, connectionOpen]);
  const hasOneWinAccount = async () => {
    const { data, error } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'status' } });
    if (error) return true;
    setOneWinConnected(Boolean(data?.connected));
    return Boolean(data?.connected);
  };
  const changeGlobalState = async (nextEnabled: boolean) => {
    // Tier A que já concluiu a demonstração (20 operações): re-ativar abre a conversão.
    if (nextEnabled && mode === 'demo' && isFunnelLead && demoExhausted === true && !funnelConverted) { setConversionOpen(true); return; }
    // Tier A ligando o real: abre a conversão (R$50) em vez do fluxo real.
    if (nextEnabled && mode === 'real' && !canReal) { setConversionOpen(true); return; }
    if (nextEnabled && !requireIdIntegration(() => void changeGlobalState(true))) return;
    // Demo simulado (tier A provisionado) não exige conexão 1win ao vivo; só o demo normal exige.
    if (nextEnabled && mode === 'demo' && isFunnelLead !== true && !(await hasOneWinAccount())) { setOneWinRequiredOpen(true); return; }
    if (mode === 'real' && nextEnabled) { toast('Confirme a ativação com dinheiro real na área Conta 1win.'); return; }
    if (nextEnabled) setHackingVisible(true);
    const changed = await autoBot.setBotEnabled(nextEnabled);
    if (!changed.ok) { toast.error(changed.message); return; }
    await reloadStrategies();
    toast.success(nextEnabled
      ? readyStrategies.length > 0 ? 'Sistema ligado. Estratégias em análise.' : 'Sistema ligado. Aguardando novas estratégias.'
      : 'Bot OFF. Estratégias pausadas.');
    setTab('overview');
  };
  // Último passo da configuração guiada: liga o sistema (com as mesmas checagens
  // de segurança do resto do app) e já leva para o Histórico para acompanhar.
  const guidedActivate = async (): Promise<boolean> => {
    // Tier A ligando o real: conversão (R$50), não o fluxo real.
    if (mode === 'real' && !canReal) { setConversionOpen(true); return false; }
    if (!requireIdIntegration(() => void guidedActivate())) return false;
    if (mode === 'demo') {
      // Tier A que já concluiu a demonstração (20 operações): abre a conversão.
      if (isFunnelLead && demoExhausted === true && !funnelConverted) { setConversionOpen(true); return false; }
      // Demo simulado (tier A provisionado) não exige conta 1win; só o demo normal exige.
      if (isFunnelLead === false && !(await hasOneWinAccount())) { setOneWinRequiredOpen(true); return false; }
    } else {
      const { data, error } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'balance' } });
      if (error || !data?.connected) { toast.error('Não foi possível confirmar o saldo da 1win agora. Nenhuma aposta foi enviada.'); return false; }
    }
    const result = await autoBot.setBotEnabled(true);
    if (!result.ok) { toast.error(result.message); return false; }
    await reloadStrategies();
    // Demo com roteiro ativo: NÃO leva ao histórico com o bot ligado (os resultados
    // são forçados e não podem ser vistos sendo escritos). Fica no painel.
    if (mode === 'demo' && isFunnelLead === true) { toast.success('Sistema ligado. Acompanhe pelo painel.'); setTab('overview'); return true; }
    toast.success('Sistema ligado. Acompanhe as operações no Histórico.');
    setTab('operations');
    return true;
  };
  const toggleGlobal = async () => {
    const nextEnabled = !autoBot.enabled;
    if (nextEnabled) {
      if (mode === 'real') { toast('Confirme a ativação com dinheiro real na área Conta 1win.'); return; }
      if (otherBot.enabled) { setActivationConfirmOpen(true); return; }
    }
    await changeGlobalState(nextEnabled);
    // Lead do funil: ligou o modo demonstração -> marca a etapa no ManyLead.
    if (nextEnabled && mode === 'demo') void emitFunnelEvent('demo_usado');
  };
  const saveRealManagement = async () => {
    if (!userId) return;
    setSavingRealConfig(true);
    const globalResult = await saveAutomatoConfig({ ...config, auto_enabled: false });
    setSavingRealConfig(false);
    if (!globalResult.ok) { toast.error('Não foi possível salvar o gerenciamento real.', { description: globalResult.message }); return false; }
    await reloadStrategies();
     toast.success('Gerenciamento Real salvo e aplicado às estratégias automáticas e às manuais globais.');
    return true;
  };
  const saveDemoManagement = async () => {
    const result = await demoManagement.save({ ...demoManagement.config, auto_enabled: false, max_per_round: 0 });
    if (!result.ok) { toast.error(result.message); return false; }
    await reloadStrategies();
     toast.success('Gerenciamento Demo salvo e aplicado às estratégias automáticas e às manuais globais.');
    return true;
  };
  const managementTarget = savedStrategies.find((strategy) => strategy.id === managementTargetId) ?? null;
  const managementViewConfig = managementTargetId === 'global'
    ? globalConfig
     : managementTarget?.origin === 'automatic' || managementTarget?.managementScope === 'global'
      ? globalConfig
      : managementDraft ?? managementTarget?.config ?? globalConfig;
   const managementViewScope: ManagementScope = managementTarget?.origin === 'automatic' ? 'global' : managementTarget?.managementScope ?? 'global';
  const chooseManagementTarget = (value: string) => {
    setManagementTargetId(value);
    const target = savedStrategies.find((strategy) => strategy.id === value);
     setManagementDraft(target ? { ...(target.origin === 'automatic' || target.managementScope === 'global' ? globalConfig : target.config), auto_enabled: false } : null);
  };
  const updateManagementView = <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => {
    if (managementTargetId === 'global') setGlobalConfigValue(key, value);
    else setManagementDraft((current) => ({ ...(current ?? managementViewConfig), [key]: value }));
  };
  const saveManagementView = async () => {
    if (managementTargetId === 'global') {
      await (mode === 'demo' ? saveDemoManagement() : saveRealManagement());
      return;
    }
     if (!managementTarget || managementTarget.origin === 'automatic' || managementTarget.managementScope === 'global' || !managementDraft) return;
    setSavingRealConfig(true);
    const result = await saveCloudStrategy({ ...managementTarget, managementScope: 'individual', config: { ...managementDraft, auto_enabled: false } });
    setSavingRealConfig(false);
    if (!result.ok) toast.error(result.message); else toast.success('Gestão individual salva para esta estratégia.');
  };
  const allTimesHaveBets = timeListMode && normalizeTimeEntries(timeEntries).length > 0 && normalizeTimeEntries(timeEntries).every((e) => (e.bet_items?.length ?? 0) > 0);
  const nextStep = () => {
    const source = editingSource?.id === activeStrategyId ? editingSource : null;
    if (step === 1 && !(strategyName.trim() || source?.name.trim())) { toast.error('Informe o nome da estratégia.'); return; }
    if (step === 1 && timeListMode && normalizeTimeEntries(timeEntries).length === 0) { toast.error('Adicione pelo menos um horário.'); return; }
    if (step === 1 && !timeListMode && readingItems.length === 0 && !source?.readingItems.length) { toast.error('Monte o padrão.'); return; }
    if (step === 2 && betItems.length === 0 && !source?.betItems.length) { toast.error('Escolha onde o sistema deve apostar.'); return; }
    if (step === 1 && allTimesHaveBets) {
      // Every time already carries its own bet (e.g. generated list): skip "Entrada"; the first one is the main bet.
      if (betItems.length === 0) setBetItems(normalizeTimeEntries(timeEntries)[0].bet_items!.map((b) => ({ ...b, numbers: [...b.numbers] })) as typeof betItems);
      setStep(3); return;
    }
    setStep((current) => Math.min(4, current + 1));
  };
  const lightScope = `${userId ?? ''}:${mode}`;
  useEffect(() => {
    setLightAutomationScope(null);
  }, [lightScope, tab, variant]);
  const lightAutomationReady = generatorScopeLoaded && !generatorBusy && !tablesLoading && Boolean(ent) && !autoBot.loading && !autoBot.busy && autoBot.automaticStrategiesEnabled !== null;
  const lightCanChooseAllKinds = ent?.caps.ia_all_types === true && hasActiveLicense !== false;
  const lightSelectedGenerators = generators.filter((generator) => generator.enabled || (mode === 'demo' && generator.demoSelected));
  const lightSelectedTables = [...new Set(lightSelectedGenerators.map((generator) => generator.tableName))];
  const lightAutomaticEnabled = autoBot.automaticStrategiesEnabled === true && (mode === 'real' || lightSelectedGenerators.some((generator) => generator.enabled));
  const savedLightKinds = lightSelectedGenerators[0]?.entryKinds ?? [];
  const freeLightKinds = savedLightKinds.filter((kind) => FREE_ENTRY_KINDS.includes(kind));
  const lightKinds = lightCanChooseAllKinds ? savedLightKinds : (freeLightKinds.length ? freeLightKinds : FREE_ENTRY_KINDS);
  const validLightTables = (names: string[]) => names.filter((name) => liveTables.some((table) => table.roleta === name));
  const validLightSelection = validLightTables(lightSelectedTables);
  const [lightAutomationBusy, setLightAutomationBusy] = useState(false);
  const savingLightAutomationRef = useRef(false);
  const saveLightAutomation = async (names: string[], kinds: EntryKind[], enableDemo?: boolean) => {
    if (!lightAutomationReady || savingLightAutomationRef.current) return false;
    const selected = enableDemo === false ? names : validLightTables(names);
    if (!selected.length && enableDemo !== false) { toast.error('Escolha pelo menos uma roleta disponível.'); return false; }
    if (mode === 'real' && (!canReal || autoBot.enabled)) return false;
    const allowed = lightCanChooseAllKinds ? kinds : kinds.filter((kind) => FREE_ENTRY_KINDS.includes(kind));
    const nextKinds = allowed.length || lightCanChooseAllKinds ? allowed : FREE_ENTRY_KINDS;
    savingLightAutomationRef.current = true;
    setLightAutomationBusy(true);
    try {
      if (mode === 'demo') {
        await saveDemoAutomation(enableDemo ?? lightAutomaticEnabled, selected, nextKinds, globalConfig, demoBalance);
      } else {
        const targetType = lightSelectedGenerators[0]?.betTargetType ?? generatorBetTargetType;
        const result = await enableForTables(selected, 1, { ...globalConfig, max_per_round: 0 }, targetType, nextKinds);
        if (!result.ok) throw new Error(result.message);
      }
      await Promise.all([reloadGenerators(), autoBot.reload(), reloadStrategies()]);
      toast.success(enableDemo === undefined ? 'Configuração da IA salva.' : enableDemo ? 'Estratégias automáticas ativadas.' : 'Estratégias automáticas desativadas.');
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar a configuração da IA.');
      return false;
    } finally {
      savingLightAutomationRef.current = false;
      setLightAutomationBusy(false);
    }
  };
  const startAutomaticGeneration = async () => {
    if (generatorTables.length === 0) {
      setTab('strategies');
      setGeneratorHighlighted(true);
      setGeneratorPickerOpen(true);
      toast('Selecione as mesas para o gerador automático', {
        action: { label: 'Configurar', onClick: () => setGeneratorPickerOpen(true) },
      });
      window.setTimeout(() => generatorCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    const generatorBalance = mode === 'real' ? 1 : demoBalance;
    const result = await enableForTables(generatorTables, generatorBalance, { ...globalConfig, max_per_round: 0 }, generatorBetTargetType, generatorEntryKinds);
    if (result.ok) { setGeneratorHighlighted(false); setGeneratorPickerOpen(false); toast.success('Geração automática ligada.'); } else toast.error(result.message);
  };
  const startGuidedAutomatic = async () => {
    if (generatorTables.length === 0) { toast.error('Escolha ao menos uma mesa.'); return false; }
    const saved = await (mode === 'demo' ? saveDemoManagement() : saveRealManagement());
    if (!saved) return false;
    if (mode === 'demo') {
      try {
        await saveDemoAutomation(true, generatorTables, generatorEntryKinds, globalConfig, demoBalance);
        await Promise.all([reloadGenerators(), autoBot.reload()]);
        return true;
      } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível ligar as estratégias.'); return false; }
    }
    const result = await enableForTables(generatorTables, 1, { ...globalConfig, max_per_round: 0 }, generatorBetTargetType, generatorEntryKinds);
    if (!result.ok) { toast.error(result.message); return false; }
    toast.success('Geração automática ligada.');
    return true;
  };
  const guidedManagementFields = <GuidedManagementSteps config={globalConfig} onChange={setGlobalConfigValue} disabled={mode === 'demo' && autoBot.enabled} />;
  const guidedManagementPanel = variant === 'light'
    ? <GuidedRiskPresetPanel config={globalConfig} onChange={setGlobalConfigValue} disabled={mode === 'demo' && autoBot.enabled} />
    : <div className="space-y-3">{guidedManagementFields}{mode === 'demo' && autoBot.enabled && <p className="text-xs text-warning">Desligue o sistema Demo para alterar os valores.</p>}<p className="text-xs text-muted-foreground">Dica: comece com valores baixos. Proteção no zero fica na aba Gestão.</p></div>;
  const guidedAutomaticPanel = <div className="space-y-4">
    <div><p className="text-sm font-semibold">Mesas</p><TablePicker tables={liveTables} loading={tablesLoading} selected={generatorTables} onChange={setGeneratorTables} color="secondary" /></div>
    <div><p className="text-sm font-semibold">Onde apostar</p><BetTargetSelector value={generatorBetTargetType} onChange={setGeneratorBetTargetType} /></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <MoneyField label="Quanto apostar (ficha)" step={0.5} min={0.1} value={globalConfig.stake} onChange={(v) => setGlobalConfigValue('stake', v)} disabled={mode === 'demo' && autoBot.enabled} />
      <MoneyField label="Tentativas extras (GALEs)" step={1} min={0} max={50} value={globalConfig.gale_count} onChange={(v) => setGlobalConfigValue('gale_count', Math.round(v))} disabled={mode === 'demo' && autoBot.enabled} />
      <MoneyField label="Parar ao ganhar (Stop Win)" step={10} min={0} value={globalConfig.stop_win} onChange={(v) => setGlobalConfigValue('stop_win', v)} disabled={mode === 'demo' && autoBot.enabled} />
      <MoneyField label="Parar ao perder (Stop Loss)" step={10} min={0} value={globalConfig.stop_loss} onChange={(v) => setGlobalConfigValue('stop_loss', v)} disabled={mode === 'demo' && autoBot.enabled} />
    </div>
    {mode === 'demo' && autoBot.enabled && <p className="text-xs text-warning">Desligue o sistema Demo para alterar os valores.</p>}
    <p className="text-xs text-muted-foreground">Ajustes avançados (recomeços, proteção no zero) continuam na aba Gestão.</p>
  </div>;
  const stopAutomaticGeneration = async () => {
    if (await pauseAll()) toast.success('Geração automática pausada.'); else toast.error('Não foi possível pausar a geração automática.');
  };
  useEffect(() => { if (userId && profileReady) void syncWhatsappSupportOptIn(); }, [userId, profileReady]);


  if (userId === undefined) return <div className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background px-4 text-foreground">{authError ? <div className="w-full max-w-sm border border-border bg-card/60 p-5 text-center"><AlertTriangle className="mx-auto h-6 w-6 text-warning" /><h1 className="mt-3 font-display text-lg font-semibold">Acesso temporariamente indisponível</h1><p className="mt-2 text-sm text-muted-foreground">{authError}</p><Button className="mt-4 w-full" onClick={() => { setAuthError(null); setAuthRetry((value) => value + 1); }}><RefreshCw />Tentar novamente</Button><Button variant="outline" className="mt-2 w-full" onClick={() => { setAuthError(null); setUserId(null); void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined); }}>Entrar novamente</Button></div> : <div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" /><p className="mt-3 text-sm text-muted-foreground">Confirmando seu acesso…</p></div>}</div>;
  if (userId && !profileReady) return <div className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  // Modo completo (variant !== 'light') é EXCLUSIVO de assinantes (tier C/D).
  // Ninguém entra direto no completo: sem a permissão mode_completo vai para o /light
  // (porta de entrada principal), preservando o ?ref do funil.
  if (variant !== 'light' && userId) {
    if (!ent) return <div className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
    if (!ent.caps.mode_completo) return <Navigate to={{ pathname: '/light', search: window.location.search }} replace />;
  }
  if (!canUseAutomato(userId) || !profileReady) return (
    <OperaiLogin brokerId={funnelRef || undefined} openBroker={() => openPopup()} onRegistered={() => void emitFunnelEvent('conta_criada')} />
  );

  const editingStrategy = editingSource?.id === activeStrategyId ? editingSource : null;
  // Preenchido durante a renderização abaixo (antes de ser lido por AutoRoletaOverview) quando
  // variant === 'light', para posicionar a "Conta Real" dentro do painel em vez de no topo.
  let lightRealConnectionSlot: ReactNode = null;
  const stepNames = ['Gatilho', 'Entrada', 'Gestão', 'Revisão'];
  const betSummary = betItemsLabel(betItems, betTargetType);
  const ruleSummary = timeListMode ? `Nos horários ${normalizeTimeEntries(timeEntries).map((e) => e.time).join(', ') || '—'}, entrar em ${betSummary || '—'}.` : `Quando ${readingLabel.toLowerCase()} de ${readingItems.map((item) => item.label).join(' + ') || '—'}, entrar em ${betSummary || '—'}.`;

  // Demo com roteiro ativo + bot LIGADO: o histórico fica bloqueado, porque os
  // resultados são forçados e o usuário não pode vê-los sendo escritos ao vivo.
  const roteiroDemoRunning = mode === 'demo' && isFunnelLead === true && autoBot.enabled;
  const blockHistory = () => { toast('Desative o sistema para acessar o histórico.'); };
  const openHistory = () => { if (roteiroDemoRunning) { blockHistory(); return; } setTab('operations'); };
  const handleSectionChange = (next: MainTab) => { if (next === 'operations' && roteiroDemoRunning) { blockHistory(); return; } setTab(next); };
  return <UpgradeGateProvider api={upgradeGate}><ConnectBonusDialog userId={userId} />
    <AutoRoletaShell userId={userId} connection={{ connected: oneWinConnected, onOpen: () => openConnectionGated() }} mode={mode} onModeChange={switchMode} section={tab === 'create' ? 'strategies' : tab} onSectionChange={handleSectionChange} restrictedSections={lightRestrictedSections} lightMode={variant === 'light'} planBadge={variant === 'light' ? { planSlug: myPlanSlug, onClick: () => setPlansOpen(true) } : undefined} botState={botState} balanceLabel={mode === 'demo' ? 'Banca Demo' : 'Banca Real'} balance={modeBalance == null ? 'Saldo não confirmado' : formatBRL(Number(modeBalance))} onTutorial={() => setTutorialOpen(true)} onGuide={() => setGuideOpen(true)} onFullModeAllowed={variant === 'light' ? () => upgradeGate.guard('mode_completo', 'Modo completo') : undefined} onSignedOut={() => { setRealAccount(null); setHistoryView('live'); setUserId(null); setProfileReady(false); }}>
          {variant !== 'light' && mode === 'demo' && tab === 'overview' && <section className="mx-auto mb-4 flex w-full max-w-7xl flex-col gap-3 rounded-xl border border-border/50 bg-card/60 p-4 font-sans sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-base font-bold">Modo Demo</h2><p className="mt-0.5 text-sm text-muted-foreground">Teste estratégias em ambiente de demonstração, sem operações reais.</p></div>{oneWinConnected === false && <div className="flex items-center gap-3"><span className="flex items-center gap-1.5 text-sm text-muted-foreground"><span className="h-2 w-2 rounded-full bg-warning" />Conta não conectada</span><Button size="sm" variant="outline" className="border-primary/50 text-primary hover:text-primary" onClick={() => openConnectionGated()}>Conectar conta</Button></div>}</section>}
          {(() => {
            if (mode !== 'real' || !userId) return null;
            const realConnection = <AutoRoletaRealConnection variant={variant === 'light' ? 'light' : 'real'} userId={userId} onOpenConnection={() => openConnectionGated()} onConnectedChange={setOneWinConnected} enabled={autoBot.enabled} busy={autoBot.busy} onStatus={setRealAccount} onActivate={handleRealActivate} onStop={async () => { const result = await autoBot.setBotEnabled(false); if (result.ok) toast.success('Sistema Real desligado.'); else toast.error(result.message); }} />;
            // Acesso /light: a "Conta Real" não fica solta no topo — é renderizada dentro do
            // painel (AutoRoletaOverview), logo abaixo do card da Vitrine ao Vivo, com visual
            // compacto combinando com o novo design. No produto completo, nada muda.
            if (variant === 'light') { lightRealConnectionSlot = tab === 'overview' ? realConnection : null; return null; }
            // Mesmo container dos blocos irmaos abaixo: sem isso a margem
            // esquerda deste cartao destoava de todo o resto da pagina.
            return <div hidden={tab !== 'overview'} className="mx-auto mb-4 w-full max-w-7xl">{realConnection}</div>;
          })()}
          {/* O banner de "configuração guiada" e a faixa de "gerenciamento em
              uso" foram removidos daqui a pedido: deixavam o topo poluído e
              ambos já têm entrada própria no menu lateral ("Configuração
              guiada" e "Gestão"). */}
          {variant === 'light' && tab === 'overview' && mode === 'demo' && isFunnelLead && demoExhausted === true && !funnelConverted && (
            <section aria-label="Oferta de 7 dias grátis do OperAI" className="mx-auto mb-3 w-full max-w-7xl rounded-xl border border-primary/25 bg-surface">
              <LightDashboardNotice
                icon={CheckCircle2}
                title="Ganhe 7 dias de uso grátis do OperAI"
                description="Você concluiu as 20 operações da Demo."
                action="Ver como ganhar"
                onAction={() => setConversionOpen(true)}
              />
            </section>
          )}
          {tab === 'overview' && <AutoRoletaOverview variant={variant === 'light' ? 'light' : 'default'} realConnectionSlot={lightRealConnectionSlot} onEditDemoBalance={mode === 'demo' ? async (value) => { setDemoBalance(value); const ok = await demoReport.reset(value); if (ok) toast.success('Saldo da banca Demo atualizado.'); else toast.error('Não foi possível atualizar o saldo.'); return Boolean(ok); } : undefined} analysisStrategies={readyStrategies} mode={mode} botEnabled={autoBot.enabled} botState={botState} generatorState={generatorState} readyCount={readyStrategies.length} tableCount={liveTables.length} openOperation={openOperation} recentOperations={mode === 'real' ? visibleOperations.filter((operation) => !operation.stale) : visibleOperations} balance={modeBalance == null ? null : Number(modeBalance)} initialBalance={mode === 'demo' ? demoReport.wallet.initialBalance : realReport.initialBalance} botSession={autoBot.session} stopWin={globalConfig.stop_win} stopLoss={globalConfig.stop_loss} periodResult={modeProfit} periodLabel={mode === 'demo' ? 'desde o último reinício' : 'desde que o sistema foi ligado'} onPrimaryAction={() => { if (readyStrategies.length === 0 && !autoBot.enabled) { setTab('strategies'); return; } void toggleGlobal(); }} primaryLabel={readyStrategies.length === 0 && !autoBot.enabled ? 'Criar estratégia' : autoBot.enabled ? 'Desligar sistema' : autoBot.session?.stopReason ? 'Iniciar nova sessão' : 'Ligar sistema'} primaryDisabled={busy || autoBot.busy || autoBot.loading} onOpenOperations={openHistory} onOpenManagement={() => setTab('management')} onOpenStrategies={() => setTab('strategies')} chart={mode === 'demo' ? <AutomatoBalanceChart userId={userId ?? null} mode="demo" operations={demoReport.chartOperations} initialBalance={demoReport.wallet.initialBalance} operationLimit={demoReport.chartLimit} onOperationLimitChange={demoReport.setChartLimit} /> : realReport.initialBalance != null ? <AutomatoBalanceChart userId={userId ?? null} mode="real" operations={realReport.chartOperations} initialBalance={realReport.initialBalance} operationLimit={realReport.chartLimit} onOperationLimitChange={realReport.setChartLimit} initialLabel="Primeiro saldo confirmado" /> : <p className="py-16 text-center text-sm text-muted-foreground">O gráfico será formado após a primeira operação com saldo confirmado pela 1win.</p>} />}

        {tab === 'management' && variant === 'light' && <div className="mx-auto max-w-[430px] px-1 pb-8" style={{ color: '#eef3f0' }}>
          <h1 className="text-lg font-bold">Gestão</h1>
          <p className="mt-1 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>Escolha o perfil de risco usado pelo sistema no modo {mode === 'demo' ? 'Demo' : 'Real'}.</p>
          <div className="mt-4">
            <LightRiskPresetPanel config={globalConfig} onChange={setGlobalConfigValue} disabled={mode === 'demo' && autoBot.enabled} saving={mode === 'demo' ? (demoManagement.busy || demoManagement.loading) : savingRealConfig} onSave={() => void (mode === 'demo' ? saveDemoManagement() : saveRealManagement())} licensed={hasActiveLicense === true} onOpenPlans={() => setPlansOpen(true)} />
          </div>
        </div>}
        {tab === 'management' && variant !== 'light' && <section className="mx-auto max-w-6xl space-y-8">
          {masanielloActive && <div className="rounded-xl border border-primary/60 bg-primary/10 p-4 text-sm"><p className="font-semibold">Gerenciamento Masaniello ativo</p><p className="text-muted-foreground">Substituído pelo Masaniello: os valores, gales, ciclos e stops desta tela não são usados enquanto o Masaniello estiver ativo. <button type="button" className="font-medium text-primary underline" onClick={() => setTab('masaniello')}>Abrir Masaniello</button></p></div>}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Gestão</h1><p className="mt-1 text-sm text-muted-foreground">Controle sua banca, limites e exposição operacional.</p><p className="mt-3 text-xs text-muted-foreground"><span className={cn('font-semibold', mode === 'real' ? 'text-destructive/90' : 'text-primary')}>Gestão global — {mode === 'demo' ? 'Demo' : 'Real'}</span> · Estas configurações são aplicadas às estratégias definidas como Global no modo {mode === 'demo' ? 'Demo' : 'Real'}.</p></div>
           <div className="w-full lg:max-w-sm"><Label>Escopo da gestão</Label><p className="text-xs text-muted-foreground">Escolha quais estratégias utilizam estas configurações.</p><Select value={managementTargetId} onValueChange={chooseManagementTarget}><SelectTrigger className="mt-2 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="global">Global — {mode === 'demo' ? 'Demo' : 'Real'}</SelectItem>{savedStrategies.map((strategy) => <SelectItem key={strategy.id} value={strategy.id}>{strategy.name}</SelectItem>)}</SelectContent></Select>{managementTarget && <p className="mt-2 text-xs text-muted-foreground">{managementTarget.origin === 'automatic' || managementTarget.managementScope === 'global' ? 'Esta estratégia acompanha a gestão global deste modo; altere a opção Global para atualizar seus valores.' : 'Gestão individual: ficha e progressões pertencem somente a esta estratégia; os limites de parada continuam globais.'}</p>}</div></div>

             <AutoRoletaManagement betChoices={(managementTarget ?? [...savedStrategies.filter((s) => s.active && (s.origin === 'automatic' || s.managementScope === 'global'))].sort((a, b) => b.betItems.length - a.betItems.length)[0])?.betItems.map((item) => item.key)} config={managementViewConfig} balance={modeBalance} mode={mode} scope={managementViewScope} strategyName={managementTarget?.name} mainUnits={managementTarget ? Math.max(1, managementTarget.betItems.filter((item) => item.key !== 'number:0' && item.key !== 'choice:zero').length) : Math.max(1, ...savedStrategies.filter((s) => s.active && (s.origin === 'automatic' || s.managementScope === 'global')).map((s) => s.betItems.filter((item) => item.key !== 'number:0' && item.key !== 'choice:zero').length))} disabled={(mode === 'demo' && autoBot.enabled) || Boolean(managementTarget && (managementTarget.origin === 'automatic' || managementTarget.managementScope === 'global'))} saving={mode === 'demo' ? demoManagement.busy || demoManagement.loading : savingRealConfig} botSession={autoBot.session} globalStopWin={globalConfig.stop_win} globalStopLoss={globalConfig.stop_loss} onChange={updateManagementView} onSave={() => void saveManagementView()} />
<div className="mt-6 space-y-4">{managementTarget && <StrategyTimeEntries key={managementTarget.id} strategyId={managementTarget.id} strategyName={managementTarget.name} />}<OperationSchedules userId={userId} mode={mode} strategies={savedStrategies.map((s) => ({ id: s.id, name: s.name }))} /></div>
        </section>}
        {tab === 'entry' && masanielloActive && <div className="mx-auto mb-4 max-w-4xl rounded-xl border border-primary/60 bg-primary/10 p-4 text-sm"><p className="font-semibold">Gerenciamento Masaniello ativo</p><p className="text-muted-foreground">O valor das entradas vem do Masaniello. A Progressão Manual desta tela fica sem efeito; os filtros de entrada continuam valendo.</p></div>}
        {tab === 'community' && userId && <CommunityStrategies userId={userId} mode={mode} onImported={() => { void reloadStrategies(); setTab('strategies'); }} onAutofollowChanged={() => { void reloadStrategies(); }} />}
        {tab === 'masaniello' && userId && <MasanielloTab userId={userId} mode={mode} strategies={savedStrategies.filter((s) => s.ready && s.lifecycle === 'active' && s.managementScope !== 'individual').map((s) => ({ id: s.id, name: s.name, betItems: s.betItems as unknown[], tableNames: s.tableNames }))} onChanged={() => { void autoBot.reload(); void loadMasanielloActive(); }} />}
        {tab === 'entry' && userId && <EntryConditionsPanel userId={userId} mode={mode} globalCounts={{ gales: globalConfig.gale_count, cycles: globalConfig.cycle_count }} strategies={savedStrategies.map((s) => ({ id: s.id, name: s.name, chips: s.betItems.reduce((sum, item) => sum + itemChips(item), 0), ownManagement: s.origin !== 'automatic' && s.managementScope === 'individual', gales: s.config.gale_count, cycles: s.config.cycle_count, betItems: s.betItems as unknown[] }))} />}
         {tab === 'operations' && roteiroDemoRunning && (
          <div className="mx-auto min-w-0 w-full max-w-7xl">
            <section className="rounded-[var(--radius-card)] bg-surface p-6 text-center sm:p-10">
              <AlertTriangle className="mx-auto h-8 w-8 text-warning" />
              <h2 className="mt-3 font-display text-lg font-semibold">Histórico indisponível com o sistema ligado</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Para acessar o histórico das operações, desative o sistema primeiro. Enquanto ele estiver operando, acompanhe pelo painel.</p>
              <Button className="mt-5" onClick={() => setTab('overview')}>Voltar ao painel</Button>
            </section>
          </div>
        )}
         {tab === 'operations' && !roteiroDemoRunning && (
          <div className="mx-auto min-w-0 w-full max-w-7xl space-y-10">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Histórico</h2><p className="mt-1 text-sm text-muted-foreground">Acompanhe suas operações, resultados e evolução da banca.</p></div><div className="flex items-center gap-2">{tutorial && <div className="flex rounded-full bg-surface p-1" aria-label="Origem das operações"><Button size="sm" variant={showingTutorial ? 'ghost' : 'secondary'} onClick={() => setHistoryView('live')}>Operações atuais</Button><Button size="sm" variant={showingTutorial ? 'secondary' : 'ghost'} onClick={() => setHistoryView('tutorial')}>Histórico simulado</Button></div>}<Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="Como os sinais simultâneos são escolhidos"><Activity className="h-4 w-4 text-muted-foreground" /></Button></TooltipTrigger><TooltipContent>Uma operação por vez; entre sinais simultâneos, entra a estratégia com melhor desempenho.</TooltipContent></Tooltip></div></div>
            <AutomatoOperationsFeed key={`${mode}-${showingTutorial ? 'tutorial' : 'live'}`} demo={mode === 'demo'} tutorial={showingTutorial} events={showingTutorial ? [] : mode === 'demo' ? demoFeedEvents : realReport.events} operations={showingTutorial ? tutorial?.operations : mode === 'demo' ? demoReport.operations : realReport.operations} reportOperations={showingTutorial ? tutorial?.operations : mode === 'demo' ? demoReport.reportOperations : realReport.reportOperations} reportLoading={showingTutorial ? false : mode === 'demo' ? demoReport.reportLoading : realReport.reportLoading} onOpenReport={() => { if (!showingTutorial) void (mode === 'demo' ? demoReport.loadReport() : realReport.loadReport()); }} scoreboard={showingTutorial ? tutorialScoreboard : mode === 'demo' ? demoReport.scoreboard : realReport.scoreboard} running={overallRunning} summaryAside={mode === 'demo' && !showingTutorial ? <section className="flex min-w-0 flex-col rounded-[var(--radius-card)] bg-surface p-5"><div className="flex items-center gap-2"><WalletCards className="h-4 w-4 text-muted-foreground" /><h3 className="text-sm font-medium text-muted-foreground">Desde o último reinício</h3></div><p className={cn('mt-3 truncate font-display text-3xl font-semibold tabular-nums tracking-tight', demoReport.wallet.sessionProfit > 0 ? 'text-success' : demoReport.wallet.sessionProfit < 0 ? 'text-destructive' : 'text-foreground')}>{formatSignedBRL(demoReport.wallet.sessionProfit)}</p><dl className="mt-4 grid grid-cols-2 gap-3"><div><dt className="text-xs text-muted-foreground">Banca inicial</dt><dd className="mt-1 text-sm font-medium tabular-nums">{formatBRL(demoReport.wallet.initialBalance)}</dd></div><div><dt className="text-xs text-muted-foreground">Banca atual</dt><dd className="mt-1 text-sm font-medium tabular-nums">{formatBRL(demoReport.wallet.currentBalance)}</dd></div></dl><Collapsible className="mt-4"><CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground"><RefreshCw />Reiniciar banca</Button></CollapsibleTrigger><CollapsibleContent><div className="mt-2 space-y-3 rounded-2xl bg-surface-muted/40 p-3"><MoneyField label="Novo saldo inicial" step={10} min={1} value={demoBalance} onChange={setDemoBalance} /><Button variant="secondary" size="sm" className="w-full" onClick={() => { if (window.confirm('Reiniciar a banca e pausar todas as operações demo?')) void demoReport.reset(demoBalance).then((ok) => ok ? toast.success('Banca reiniciada e resultado zerado.') : toast.error('Não foi possível reiniciar a banca.')); }}>Confirmar reinício</Button></div></CollapsibleContent></Collapsible></section> : undefined} />
            {mode === 'demo' && <section className="min-w-0"><div className="mb-4"><h2 className="font-display text-xl font-semibold tracking-tight">{showingTutorial ? 'Evolução simulada da banca' : 'Evolução da banca'}</h2><p className="mt-1 text-sm text-muted-foreground">Saldo após cada operação concluída.</p></div><div className="rounded-[var(--radius-card)] bg-surface p-4 sm:p-6">{showingTutorial ? tutorialChart : <AutomatoBalanceChart userId={userId ?? null} mode="demo" operations={demoReport.chartOperations} initialBalance={demoReport.wallet.initialBalance} operationLimit={demoReport.chartLimit} onOperationLimitChange={demoReport.setChartLimit} />}</div></section>}
            {mode === 'real' && <section className="min-w-0"><div className="mb-4"><h2 className="font-display text-xl font-semibold tracking-tight">{showingTutorial ? 'Evolução simulada da banca' : 'Evolução da banca'}</h2><p className="mt-1 text-sm text-muted-foreground">{showingTutorial ? 'Saldo após cada operação concluída.' : 'Saldo após cada operação concluída · somente saldos confirmados pela 1win.'}</p></div><div className="rounded-[var(--radius-card)] bg-surface p-4 sm:p-6">{showingTutorial ? tutorialChart : realReport.initialBalance != null ? <AutomatoBalanceChart userId={userId ?? null} mode="real" operations={realReport.chartOperations} initialBalance={realReport.initialBalance} operationLimit={realReport.chartLimit} onOperationLimitChange={realReport.setChartLimit} initialLabel="Primeiro saldo confirmado" /> : <p className="py-16 text-center text-sm text-muted-foreground">O gráfico será formado após a primeira operação com saldo confirmado pela 1win.</p>}</div></section>}
            {!showingTutorial && <EntryFamilyRanking userId={userId ?? null} mode={mode} />}
          </div>
        )}

        {tab === 'connection' && variant === 'light' && userId && <div className="mx-auto max-w-[430px] px-1 pb-8" style={{ color: '#eef3f0' }}>
          <h1 className="text-lg font-bold">Conexão</h1>
          <p className="mt-1 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>Conecte, troque ou desconecte a conta 1win usada pelo sistema.</p>
          <div className="mt-4">
            <AutoRoletaRealConnection variant="light" compact={false} showActivation={mode === 'real'} userId={userId} onConnectedChange={setOneWinConnected} enabled={autoBot.enabled} busy={autoBot.busy} onStatus={setRealAccount} onActivate={handleRealActivate} onStop={async () => { const result = await autoBot.setBotEnabled(false); if (result.ok) toast.success('Sistema Real desligado.'); else toast.error(result.message); }} />
          </div>
          {mode === 'demo' && <p className="mt-3 text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Você está no modo Demo. Conectar a conta já deixa tudo pronto para quando quiser usar o modo Real.</p>}
        </div>}

        {tab === 'settings' && variant === 'light' && <div className="mx-auto max-w-[430px] px-1 pb-8" style={{ color: '#eef3f0' }}>
          <h1 className="text-lg font-bold">Mais</h1>
          <p className="mt-1 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>Outras opções do sistema.</p>
          <div className="mt-4 divide-y overflow-hidden rounded-2xl border" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)' }}>
            {[
              { label: 'Ver planos', onClick: () => setPlansOpen(true) },
              { label: 'Videoaulas', onClick: () => setTab('academy') },
              { label: 'Suporte', onClick: () => window.dispatchEvent(new Event('operai:open-support')) },
              { label: 'Tutorial rápido', onClick: () => setTutorialOpen(true) },
              { label: 'Assistente guiado', onClick: () => setGuideOpen(true) },
              { label: 'Modo completo (Premium Advanced)', onClick: () => navigate('/autoroleta') },
            ].map((item) => <button key={item.label} type="button" onClick={item.onClick} className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium transition-colors hover:bg-white/5" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
              {item.label}<ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'rgba(255,255,255,0.4)' }} />
            </button>)}
          </div>
        </div>}

        <Dialog open={tab === 'create'} onOpenChange={(open) => { if (!open) setTab('strategies'); }}>
          <DialogContent className="roleta-theme left-0 top-0 flex h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden border-0 bg-background p-0 text-foreground sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[1100px] sm:rounded-[var(--radius-card)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:border">
            <DialogHeader className="z-20 shrink-0 border-b border-border/60 bg-background px-5 py-5 pr-12 text-left sm:px-8">
              <DialogTitle className="font-display text-xl font-semibold tracking-tight">{editingStrategy ? 'Editar estratégia' : 'Criar estratégia manual'}</DialogTitle>
              <DialogDescription>Monte sua estratégia passo a passo.</DialogDescription>
            </DialogHeader>
            <section ref={strategyFormScrollRef} className="min-h-0 min-w-0 w-full flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-6 sm:px-8 sm:py-8">
            {editingStrategy && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] bg-primary/5 px-5 py-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase text-primary">Editando estratégia {editingStrategy.origin === 'automatic' ? 'automática' : 'própria'}</p><p className="truncate text-sm font-semibold">{editingStrategy.name}</p></div><Button variant="outline" size="sm" onClick={newStrategy}><X />Cancelar edição</Button></div>}
            <p className="mb-6 text-sm font-medium text-primary sm:hidden">Etapa {step} de 4 — {stepNames[step - 1]}</p><ol className="mb-10 hidden items-center sm:flex">{stepNames.map((name, index) => { const n = index + 1; const done = n < step; const current = n === step; return <li key={name} className="flex min-w-0 flex-1 items-center last:flex-none"><button type="button" disabled={n >= step} onClick={() => setStep(n)} className={cn('flex items-center gap-2.5 rounded-full py-1 pr-2 text-sm transition-colors disabled:cursor-default', current ? 'font-semibold text-foreground' : done ? 'text-muted-foreground hover:text-foreground' : 'text-muted-foreground/60')}><span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', current ? 'bg-primary text-primary-foreground' : done ? 'bg-primary/15 text-primary' : 'bg-surface-muted text-muted-foreground')}>{done ? <Check className="h-4 w-4" /> : n}</span>{name}</button>{index < 3 && <span className={cn('mx-4 h-px flex-1', done ? 'bg-primary/40' : 'bg-border/60')} />}</li>; })}</ol>
            <div className="min-w-0">
               {step === 1 && <div className="space-y-8">
                <div><h2 className="font-display text-2xl font-semibold tracking-tight">Como esta estratégia será ativada?</h2><p className="mt-2 text-sm text-muted-foreground">Escolha o evento que dará início à entrada.</p></div>
                <div className="max-w-md"><Label htmlFor="strategy-name" className="text-sm font-medium">Nome da estratégia</Label><Input id="strategy-name" className="mt-2 h-11 rounded-xl border-transparent bg-surface-muted/60 px-4 focus-visible:border-primary/40" maxLength={60} value={strategyName} onChange={(event) => setStrategyName(event.target.value)} placeholder="Ex.: Estratégia da noite" /></div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Tipo de gatilho">{[...READING_MODES.map((item) => ({ key: item.id as string, label: item.label, description: TRIGGER_COPY[item.id], example: item.detail, icon: item.icon, selected: !timeListMode && readingMode === item.id, onPick: () => { setTimeListMode(false); setReadingMode(item.id); } })), { key: 'time-list', label: 'Lista de horários', description: 'Ativa nos horários que você definir.', example: 'Ex.: entradas programadas ao longo do dia', icon: Clock, selected: timeListMode, onPick: () => setTimeListMode(true) }].map((item) => { const Icon = item.icon; return <button key={item.key} type="button" role="radio" aria-checked={item.selected} onClick={item.onPick} className={cn('group relative flex min-h-[9.5rem] flex-col items-start gap-3 rounded-[var(--radius-card)] p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50', item.selected ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-surface hover:bg-surface-muted/70')}><span className={cn('flex h-10 w-10 items-center justify-center rounded-xl transition-colors', item.selected ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-muted-foreground group-hover:text-foreground')}><Icon className="h-5 w-5" /></span>{item.selected && <CheckCircle2 className="absolute right-4 top-4 h-4 w-4 text-primary" aria-hidden />}<span><span className={cn('block font-display text-base font-semibold', item.selected ? 'text-primary' : 'text-foreground')}>{item.label}</span><span className="mt-1 block text-sm leading-5 text-muted-foreground">{item.description}</span><span className="mt-2 block text-xs text-muted-foreground/70">{item.example}</span></span></button>; })}</div>
                {timeListMode ? <div><TimeEntriesDraftEditor value={timeEntries} onChange={setTimeEntries} tables={liveTables.map((t) => t.roleta)} onGenerated={(g) => { autoListGenerationRef.current = g; if (g) setSelectedTables(g.params.tables); }} toItem={(area) => area.type === 'choice' && area.betType === 'zero' ? { key: 'number:0', label: 'Número 0', numbers: [0] } : tableAreaToItem(area)} /></div> : <div className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6"><h3 className="font-display text-base font-semibold">{readingMode === 'repetition' ? 'Configurar repetição' : readingMode === 'absence' ? 'Configurar ausência' : 'Configurar sequência'}</h3><p className="mt-1 text-sm text-muted-foreground">{readingMode === 'sequence' ? 'Clique na mesa na ordem em que os resultados devem sair.' : 'Defina a quantidade e clique na mesa para escolher o que observar.'}</p>{readingMode !== 'sequence' && <div className="mt-4 max-w-48"><MoneyField label={readingMode === 'repetition' ? 'Quantas vezes seguidas?' : 'Por quantas rodadas?'} min={1} max={99} value={readingCount} onChange={(value) => setReadingCount(Math.floor(value))} /></div>}<div className="mt-5 min-w-0">{advancedAllowed ? <AdvancedBetPicker userId={userId} mode={mode} items={readingItems} sequence={readingMode === 'sequence'} showCost={false} title="Mesa e Race da regra" onChange={setReadingItems} /> : <RouletteBettingTable selectedKeys={selectedKeys} onSelect={selectTableArea} />}</div><ItemChips title="Regra escolhida" color="primary" items={readingItems} sequence={readingMode === 'sequence'} onRemove={(index) => setReadingItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} onClear={() => setReadingItems([])} /></div>}
              </div>}
              {step === 2 && <div className="space-y-8"><div><h2 className="font-display text-2xl font-semibold tracking-tight">Onde você quer entrar?</h2><p className="mt-2 text-sm text-muted-foreground">Defina a aposta realizada quando o gatilho for confirmado.</p></div>{!advancedAllowed && <BetTargetSelector value={betTargetType} onChange={changeBetTargetType} />}{!advancedAllowed && <div className="rounded-[var(--radius-card)] bg-surface p-4 sm:p-6"><RouletteBettingTable selectedKeys={selectedKeys} onSelect={selectTableArea} selectionMode={betTargetType} /></div>}<AdvancedBetPicker userId={userId} mode={mode} items={betItems} chipValue={managementDraft?.stake} onChange={(items) => { if (betTargetType !== 'mixed' && items.some((it) => !isCompatibleBetItem(it, betTargetType))) setBetTargetType('mixed'); setBetItems(items); }} />{betTargetType !== 'outside' && betItems.some((item) => item.key.startsWith('number:')) && <p className="mt-4 text-sm"><span className="text-muted-foreground">Números selecionados: {betItems.filter((item) => item.key.startsWith('number:')).length}</span> <span className="ml-1 font-semibold text-secondary tabular-nums">{exactNumbersLabel(betItems.filter((item) => item.key.startsWith('number:')))}</span></p>}<ItemChips title={betTargetLabel(betTargetType)} color="secondary" items={betItems} onRemove={(index) => setBetItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} onClear={() => setBetItems([])} /><div className="rounded-[var(--radius-card)] bg-primary/5 px-5 py-4"><p className="text-xs font-medium text-muted-foreground">Entrada selecionada</p><p className="mt-1 text-sm font-semibold">{betItems.length ? `Entrar em ${betItems.map((item) => item.label).join(' + ')}` : 'Nenhuma entrada escolhida ainda.'}</p></div></div>}
                 {step === 3 && <div className="space-y-8"><div><h2 className="font-display text-2xl font-semibold tracking-tight">Como quer gerenciar esta estratégia?</h2><p className="mt-2 text-sm text-muted-foreground">Use a gestão global ou defina regras específicas.</p></div><div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de gestão">{([['global', 'Usar gestão global', 'Recomendado', 'Esta estratégia seguirá as configurações definidas no menu Gestão.'], ['individual', 'Configuração individual', 'Avançado', 'Defina valores exclusivos para esta estratégia.']] as const).map(([id, title, badge, text]) => { const on = managementScope === id; return <button key={id} type="button" role="radio" aria-checked={on} onClick={() => setManagementScope(id)} className={cn('relative rounded-[var(--radius-card)] p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50', on ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-surface hover:bg-surface-muted/70')}>{on && <CheckCircle2 className="absolute right-4 top-4 h-4 w-4 text-primary" aria-hidden />}<span className={cn('inline-block rounded-full px-2 py-0.5 text-[11px] font-medium', id === 'global' ? 'bg-success/10 text-success' : 'bg-surface-muted text-muted-foreground')}>{badge}</span><span className={cn('mt-3 block font-display text-base font-semibold', on && 'text-primary')}>{title}</span><span className="mt-1 block text-sm leading-5 text-muted-foreground">{text}</span></button>; })}</div>{managementScope === 'individual' ? <ManagementStep realMin={mode === 'real'} config={strategyConfig} setConfig={setStrategyConfigValue} projected={projected} balance={mode === 'demo' ? demoReport.wallet.currentBalance : Number.POSITIVE_INFINITY} /> : <div className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6"><h3 className="font-display text-base font-semibold">Gestão global atual</h3><dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">{[['Ficha', formatBRL(globalConfig.stake)], ['Tentativas', String(globalConfig.gale_count + 1)], ['Recomeços', String(globalConfig.cycle_count)], ['Proteção', globalConfig.zero_protection ? 'Zero' : 'Desativada'], ['Stop Win', limitLabel(globalConfig.stop_win, globalConfig.stop_limit_unit)], ['Stop Loss', limitLabel(globalConfig.stop_loss, globalConfig.stop_limit_unit)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{v}</dd></div>)}<div><dt className="text-xs text-muted-foreground">Exposição máxima</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-warning">{formatBRL(projected)}</dd></div></dl><details className="group mt-6 border-t border-border/60 pt-4"><summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-primary"><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />Ajustar gestão global</summary><div className="mt-4">{guidedManagementFields}</div>{mode === 'demo' && autoBot.enabled && <p className="mt-2 text-xs text-warning">Desligue o sistema Demo para alterar os valores.</p>}<Button type="button" variant="secondary" size="sm" className="mt-4" disabled={mode === 'demo' && autoBot.enabled} onClick={() => void (mode === 'demo' ? saveDemoManagement() : saveRealManagement())}><Gauge />Salvar gestão global</Button></details></div>}</div>}
                {step === 4 && <div className="space-y-8"><div><h2 className="font-display text-2xl font-semibold tracking-tight">Revise e escolha as mesas</h2><p className="mt-2 text-sm text-muted-foreground">Confira sua estratégia antes de salvar.</p></div><div className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6"><h3 className="font-display text-base font-semibold">Mesas</h3><TablePicker tables={liveTables} loading={tablesLoading} selected={selectedTables} onChange={setSelectedTables} color="primary" /></div><div className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-7"><p className="text-xs font-medium text-muted-foreground">Resumo da estratégia</p><h3 className="mt-1 truncate font-display text-xl font-semibold">{strategyName.trim() || editingStrategy?.name || 'Sem nome'}</h3><p className="mt-3 break-words text-sm leading-6 text-muted-foreground">{ruleSummary}</p><dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border/60 pt-5 lg:grid-cols-4"><div><dt className="text-xs text-muted-foreground">Gatilho</dt><dd className="mt-1 text-sm font-semibold">{timeListMode ? 'Lista de horários' : READING_MODES.find((m) => m.id === readingMode)?.label}</dd></div><div className="min-w-0"><dt className="text-xs text-muted-foreground">Entrada</dt><dd className="mt-1 truncate text-sm font-semibold">{betItems.map((item) => item.label).join(' + ') || '—'}</dd></div><div><dt className="text-xs text-muted-foreground">Ficha principal</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{formatBRL(effectiveStrategyConfig.stake)}</dd></div><div><dt className="text-xs text-muted-foreground">Tentativas</dt><dd className="mt-1 font-semibold">{effectiveStrategyConfig.gale_count + 1} por recomeço</dd></div><div><dt className="text-xs text-muted-foreground">Proteção no zero</dt><dd className="mt-1 font-semibold">{effectiveStrategyConfig.zero_protection ? `Ativa · ${formatBRL(effectiveStrategyConfig.zero_stake && effectiveStrategyConfig.zero_stake > 0 ? effectiveStrategyConfig.zero_stake : Math.max(0.1, Math.round(effectiveStrategyConfig.stake * 0.1 * 100) / 100))}` : 'Desativada'}</dd></div><div><dt className="text-xs text-muted-foreground">Gestão</dt><dd className="mt-1 font-semibold">{managementScope === 'global' ? 'Global' : 'Individual'}</dd></div><div><dt className="text-xs text-muted-foreground">Recomeços</dt><dd className="mt-1 font-semibold">{effectiveStrategyConfig.cycle_scope === 'global' ? 'Globais entre estratégias' : 'Por estratégia'}</dd></div><div><dt className="text-xs text-muted-foreground">Mesas</dt><dd className="mt-1 break-words font-semibold">{selectedTables.length ? selectedTables.map(friendlyTableName).join(', ') : 'Nenhuma selecionada'}</dd></div></dl></div><div className="rounded-[var(--radius-card)] bg-warning/5 px-5 py-4"><p className="text-xs font-medium text-warning">Exposição máxima projetada</p><p className="mt-1 text-lg font-semibold tabular-nums text-warning">{formatBRL(projected)}</p><p className="mt-1 text-xs text-muted-foreground">Valor máximo projetado considerando a configuração atual.</p></div>{selectedTables.length === 0 && <p className="mt-3 text-sm font-medium text-warning">Selecione pelo menos uma mesa para salvar.</p>}</div>}
            </div>
            </section>
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-background px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-8 sm:pb-5"><Button type="button" variant="ghost" onClick={() => { if (step === 1) setTab('strategies'); else setStep((current) => (current === 3 && allTimesHaveBets ? 1 : Math.max(1, current - 1))); }}><ArrowLeft />Voltar</Button>{step < 4 ? <Button onClick={nextStep}>Próximo<ArrowRight /></Button> : <Button disabled={busy} onClick={() => void saveStrategy()}><CheckCircle2 />Salvar estratégia</Button>}</div>
          </DialogContent>
        </Dialog>

        {tab === 'strategies' && variant === 'light' && <div className="mx-auto max-w-[430px] px-1 pb-8" style={{ color: '#eef3f0' }}>
          <h1 className="text-lg font-bold">Estratégias</h1>
          <p className="mt-1 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>Estratégias automáticas por I.A, geradas e ajustadas para você.</p>
          <div className="mt-4 rounded-2xl border p-4" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Estratégias automáticas</p>
                <p className="mt-0.5 text-xs text-white/60">{lightAutomationBusy ? 'Salvando…' : !lightAutomationReady ? 'Carregando configuração…' : !lightAutomaticEnabled ? 'Desativadas neste modo' : !validLightSelection.length ? 'Escolha as roletas para começar' : autoBot.enabled ? 'Ativadas neste modo' : 'Permitidas quando o sistema estiver ligado'}</p>
              </div>
              <Switch aria-label="Usar estratégias automáticas" checked={lightAutomaticEnabled} disabled={!lightAutomationReady || lightAutomationBusy || (mode === 'real' && (!canReal || autoBot.enabled))} onCheckedChange={(checked) => {
                if (checked && !validLightSelection.length) { setLightAutomationScope(lightScope); return; }
                if (mode === 'demo') void saveLightAutomation(lightSelectedTables, lightKinds, checked);
                else void toggleAutomaticStrategies(checked);
              }} />
            </div>
            <dl className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs">
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-white/60">Roletas</dt><dd className="text-right">{validLightSelection.length ? `${validLightSelection.length} ${validLightSelection.length === 1 ? 'selecionada' : 'selecionadas'}` : 'Nenhuma selecionada'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-white/60">Tipos de entrada</dt><dd className="min-w-0 text-right">{lightKinds.length ? `${lightKinds.slice(0, 2).map(entryKindLabel).join(', ')}${lightKinds.length > 2 ? ` +${lightKinds.length - 2}` : ''}` : 'Padrão da IA'}</dd></div>
            </dl>
            <Button type="button" variant="outline" className="mt-4 w-full border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary" disabled={!lightAutomationReady || lightAutomationBusy || (mode === 'real' && (!canReal || autoBot.enabled))} onClick={() => setLightAutomationScope(lightScope)}><Settings2 aria-hidden />Configurar IA</Button>
            {mode === 'real' && autoBot.enabled && <p className="mt-2 text-xs text-white/60">Desligue o sistema Real para alterar a configuração.</p>}
          </div>
          {lightAutomationScope === lightScope && <LightAutomationDialog
            key={lightScope} mode={mode} initialTables={validLightSelection} initialKinds={lightKinds}
            validTables={validLightTables} defaultKindsLabel={lightCanChooseAllKinds ? 'Padrão da IA' : '2 dúzias e 2 colunas'}
            renderTables={(value, onChange) => <TablePicker tables={liveTables} loading={tablesLoading} selected={value} onChange={onChange} color="primary" />}
            renderKinds={(value, onChange) => <>
              <EntryKindPicker wizard value={value} onChange={onChange}
                allowedKinds={lightCanChooseAllKinds ? undefined : FREE_ENTRY_KINDS}
                onLockedKind={(label) => upgradeGate.open(label, 'C', 'Este tipo de entrada para a IA está disponível nos planos Anual e Vitalício.')} />
              <p className="mt-3 text-xs text-muted-foreground">{lightCanChooseAllKinds ? 'Se não marcar nenhum tipo, a IA usará a configuração padrão.' : 'Se não marcar nenhum tipo, a IA usará 2 dúzias e 2 colunas.'}</p>
            </>}
            onSave={saveLightAutomation} onClose={() => setLightAutomationScope(null)}
          />}
          {([
            { key: 'automatic', title: 'Estratégias I.A.', empty: 'A I.A. ainda não gerou estratégias neste modo.', match: (s: (typeof manageableStrategies)[number]) => s.origin === 'automatic' },
            { key: 'manual', title: 'Minhas estratégias', empty: 'Você ainda não criou estratégias neste modo. Use o botão abaixo para criar a primeira.', match: (s: (typeof manageableStrategies)[number]) => s.origin === 'manual' },
            { key: 'ranking', title: 'Estratégias do ranking', empty: 'Nenhuma estratégia do ranking operando no momento.', match: (s: (typeof manageableStrategies)[number]) => s.importedFromRanking === true && s.ready && s.active },
          ]).map(({ key, title, empty, match }) => {
            const strategies = manageableStrategies.filter(match);
            return <details key={key} className="group mt-4 rounded-2xl border" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)' }}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>{strategiesLoading ? 'Carregando…' : `${strategies.length} ${strategies.length === 1 ? 'estratégia' : 'estratégias'}`}</p>
                </div>
                <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" style={{ color: 'rgba(255,255,255,0.5)' }} />
              </summary>
              <div className="max-h-[60vh] space-y-2 overflow-y-auto px-4 pb-4">
                {strategies.length === 0 ? <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>{strategiesLoading ? 'Carregando…' : empty}</p> : strategies.map((strategy) => <div key={strategy.id} className="flex items-center justify-between gap-3 rounded-2xl border p-3" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.05)' }}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{strategy.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
                      <span>{strategy.importedFromRanking ? 'Do ranking' : strategy.origin === 'automatic' ? 'Gerada por I.A' : 'Própria'}</span>
                      {strategy.ready && strategy.active && <span className="inline-flex items-center gap-1 font-medium" style={{ color: '#00e676' }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: '#00e676' }} />Operando agora</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Switch aria-label={`Usar ${strategy.name}`} checked={strategy.ready} onCheckedChange={(checked) => toggleReady(strategy.id, checked)} />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações de ${strategy.name}`}><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="roleta-theme">
                        {strategy.origin === 'manual' && !strategy.sourceDemoStrategyId && <DropdownMenuItem onSelect={() => void editStrategy(strategy)}>Editar</DropdownMenuItem>}
                        {!(strategy.sourceDemoStrategyId && strategy.managementScope === 'individual') && <DropdownMenuItem onSelect={() => {
                          if (strategy.origin === 'manual' && strategy.managementScope === 'individual') { void editStrategy(strategy); setStep(3); }
                          else { chooseManagementTarget('global'); setTab('management'); }
                        }}>Gerenciar</DropdownMenuItem>}
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void deleteStrategy(strategy)}>Excluir</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>)}
              </div>
            </details>;
          })}
          <button type="button" onClick={newStrategy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed p-3.5 text-sm font-semibold transition-colors hover:bg-white/5" style={{ borderColor: 'rgba(255,255,255,0.15)', color: '#00e676' }}>
            <Plus className="h-4 w-4" />Criar minha estratégia
          </button>
        </div>}
        {tab === 'strategies' && variant !== 'light' && (
          <div className="mx-auto max-w-7xl space-y-6">
            <SuperIACard mode={mode} onChanged={() => { void reloadStrategies(); void autoBot.reload(); }} />
            <AutoRoletaStrategyLibrary
              strategies={savedStrategies}
              realTables={tables}
              onUseInReal={(strategy) => {
                if (strategy.origin === 'manual' && !window.confirm(`Usar ${strategy.name} também no Real? A banca e o histórico Demo continuam separados. Se já houver uma cópia Real, suas regras serão atualizadas.`)) return;
                void useInReal(strategy.id).then((result) => result.ok ? toast.success('Estratégia disponível no Real, com banca e histórico separados.') : toast.error('Não foi possível disponibilizar no Real: ' + result.message));
              }}
              botEnabled={autoBot.enabled}
              automaticStrategiesEnabled={autoBot.automaticStrategiesEnabled === true}
              automaticStrategiesBusy={autoBot.busy || autoBot.automaticStrategiesEnabled === null}
              openOperation={openOperation}
              selectedIds={selectedStrategyIds}
              deleting={deletingStrategies}
              onSelect={toggleStrategySelection}
              onSelectAll={(ids) => setSelectedStrategyIds(new Set(ids))}
              onClearSelection={() => setSelectedStrategyIds(new Set())}
              onDeleteSelected={() => void deleteSelectedStrategies()}
              onToggleAutomaticStrategies={(enabled) => void toggleAutomaticStrategies(enabled)}
              onToggleReady={toggleReady}
              demoControls={mode === 'demo' ? <DemoAutomaticStrategies key={userId} generators={generators} tables={liveTables.map(t => t.roleta)} allowed={autoBot.automaticStrategiesEnabled} loading={generatorsLoading || autoBot.loading} config={globalConfig} balance={demoBalance} reload={() => Promise.all([reloadGenerators(),autoBot.reload()])} /> : undefined}
              entryKinds={mode === 'real' ? generatorEntryKinds : undefined}
              onEntryKindsChange={setGeneratorEntryKinds}
              onEdit={(strategy) => void editStrategy(strategy)}
              onManage={(strategy) => { chooseManagementTarget(strategy.id); setTab('management'); }}
              onDelete={(strategy) => void deleteStrategy(strategy)}
              onCreate={newStrategy}
              operations={mode === 'real' ? visibleOperations.filter((operation) => !operation.stale) : visibleOperations}
              generatorActive={generators.some((generator) => generator.enabled)}
              onOpenGenerator={mode === 'real' ? () => generatorCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : undefined}
              licensed={hasActiveLicense}
              onOpenPlans={() => setPlansOpen(true)}
            />
            <section hidden={mode !== 'real'} ref={generatorCardRef} className="scroll-mt-24">
              <AutoRoletaGeneratorPanel
                collapsed={autoBot.automaticStrategiesEnabled === false}
                generators={generators}
                generatedCount={automaticStrategies.length}
                selectedTables={generatorTables}
                busy={generatorBusy}
                loading={generatorsLoading}
                highlighted={generatorHighlighted}
                onChooseTables={() => setGeneratorPickerOpen(true)}
                onStart={() => void startAutomaticGeneration()}
                onPause={() => void stopAutomaticGeneration()}
              />
              <div className="mt-3 rounded-[var(--radius-card)] bg-surface p-5 sm:p-7"><p className="text-sm font-semibold">Tipo de entrada dos próximos modelos</p><p className="mt-1 text-xs text-muted-foreground">Esta escolha só é aplicada quando você ligar ou atualizar a criação.</p><BetTargetSelector value={generatorBetTargetType} onChange={setGeneratorBetTargetType} /></div>
            </section>
          </div>
        )}

      </AutoRoletaShell>
      <PlansScreen open={plansOpen} onClose={() => setPlansOpen(false)} currentPlanSlug={myPlanSlug} />
      <Drawer open={generatorPickerOpen} onOpenChange={setGeneratorPickerOpen}>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerHeader><DrawerTitle>Escolha as roletas</DrawerTitle><DrawerDescription>O gerador automático usará somente as roletas selecionadas no modo {mode === 'real' ? 'Real' : 'Demo'}.</DrawerDescription></DrawerHeader>
          <div className="min-h-0 overflow-y-auto px-4 pb-2"><TablePicker tables={liveTables} loading={tablesLoading} selected={generatorTables} onChange={setGeneratorTables} color="secondary" /></div>
          <DrawerFooter><Button disabled={generatorTables.length === 0 || generatorBusy} onClick={() => void startAutomaticGeneration()}><BrainCircuit />Usar {generatorTables.length} {generatorTables.length === 1 ? 'roleta' : 'roletas'}</Button><Button variant="ghost" onClick={() => setGeneratorPickerOpen(false)}>Cancelar</Button></DrawerFooter>
        </DrawerContent>
      </Drawer>
      <AlertDialog open={activationConfirmOpen} onOpenChange={setActivationConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader><AlertDialogTitle>Ativar modo Demo?</AlertDialogTitle><AlertDialogDescription>O sistema começará a analisar as estratégias Demo prontas.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => { setActivationConfirmOpen(false); void changeGlobalState(true); }}>Ativar Demo</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <TutorialModal open={tutorialOpen} onOpenChange={setTutorialOpen} actions={{
        openConnection: userId ? () => { setTutorialOpen(false); openConnectionGated(); } : undefined,
        createStrategy: () => { setTutorialOpen(false); newStrategy(); },
        openHistory: () => { setTutorialOpen(false); if (roteiroDemoRunning) { blockHistory(); return; } setTab('operations'); },
        openOperation: () => { setTutorialOpen(false); setTab('overview'); },
      }} />
      <TrialExpiredModal />
      <WhatsAppOptInPrompt userId={profileReady ? userId : null} />
      {userId && <OperaiSupportDrawer userId={userId} liftForBottomNav={variant === 'light'} context={{ page: tab, mode, connected: oneWinConnected, system_on: autoBot.enabled, bot_state: botState.label, strategies: savedStrategies.length, active_strategies: analyzingStrategies.length, visible_error: autoBot.error ?? null }} nav={{
        open_connection: () => openConnectionGated(), open_strategies: () => setTab('strategies'), create_strategy: newStrategy,
        open_management: () => { setManagementTargetId('global'); setTab('management'); }, open_history: openHistory,
        open_tutorial: () => setTutorialOpen(true), open_operation: () => setTab('overview'),
      }} />}
      <OneWinIdIntegrationModal national prefillId={funnelRef || undefined} open={idModalOpen} onOpenChange={setIdModalOpen} onIntegrated={() => { setIdIntegrated(true); void emitFunnelEvent('corretora_conectada'); void supabase.functions.invoke('operai-provision-funnel-demo', { body: {} }).then(() => { void refreshFunnelDemo(); void reloadStrategies(); }).catch(() => {}); const next = pendingIdAction.current; pendingIdAction.current = null; next?.(); }} />
      <OneWinRequiredModal open={oneWinRequiredOpen} onOpenChange={setOneWinRequiredOpen} onConnect={() => { setOneWinRequiredOpen(false); openConnectionGated(); }} />
      <DemoAccessModal open={demoAccessOpen} onOpenChange={setDemoAccessOpen} onUseReal={() => switchMode('real')} onOpenPlans={variant === 'light' ? () => setPlansOpen(true) : undefined} />
      {userId && <FastPlayBotPopup />}
      <FunnelConversionModal open={conversionOpen} onOpenChange={setConversionOpen} onRecharge={() => openPopup()} onConfirmDeposit={handleConfirmDeposit} />

      {userId && <OneWinConnectionDialog open={connectionOpen} onOpenChange={setConnectionOpen} userId={userId} realEnabled={realBotEnabled} onConnectedChange={setOneWinConnected} />}
      {needsProfile && <CompleteProfileModal userId={needsProfile.id} email={needsProfile.email} onDone={() => setNeedsProfile(null)} />}
      <GuidedSetup open={guideOpen} onClose={closeGuide} mode={mode} onModeChange={switchMode} hasActiveLicense={hasActiveLicense} automaticPanel={guidedAutomaticPanel} automaticReady={generatorTables.length > 0} onStartAutomatic={startGuidedAutomatic} managementPanel={guidedManagementPanel} onSaveManagement={async () => Boolean(await (mode === 'demo' ? saveDemoManagement() : saveRealManagement()))} connected={oneWinConnected} connecting={connectionOpen} onOpenConnection={openConnectionGated} onActivate={guidedActivate} />
      {upgradeGateModal}
  </UpgradeGateProvider>;
}

const GUIDED_MANAGEMENT_STEPS = [
  { key: 'stake', title: 'Ficha', help: 'Valor da primeira aposta de cada entrada.', step: 0.5, min: 0.1, max: 100000 },
  { key: 'gale_count', title: 'Gales', help: 'Quantas tentativas extras fazer depois de perder (0 a 50).', step: 1, min: 0, max: 50, int: true },
  { key: 'gale_multiplier', title: 'Multiplicador do gale', help: 'Quanto a aposta aumenta a cada gale. Ex.: 2 dobra o valor.', step: 0.01, min: 1, max: 100 },
  { key: 'cycle_count', title: 'Ciclos', help: 'Quantas novas séries começar depois de perder todos os gales (0 a 50).', step: 1, min: 0, max: 50, int: true },
  { key: 'cycle_multiplier', title: 'Multiplicador do ciclo', help: 'Quanto a ficha aumenta em cada novo ciclo.', step: 0.01, min: 1, max: 100 },
  { key: 'stop_win', title: 'Stop Win', help: 'Quanto ganhar para o robô parar sozinho.', step: 10, min: 0, max: 100000 },
  { key: 'stop_loss', title: 'Stop Loss', help: 'Quanto perder para o robô parar sozinho.', step: 10, min: 0, max: 100000 },
] as const;

// Perfis de risco do acesso /light: cada um fixa um conjunto completo de
// valores de gestão (ficha, gales, ciclos e multiplicadores, stop win/loss),
// pensado pra quem não quer mexer em número nenhum. Continua ajustável depois
// (manualmente aqui, ou na aba Gestão assim que a licença é ativada).
const RISK_PRESETS = [
  { id: 'conservador', title: 'Conservador', badge: null as string | null, desc: 'Entradas menores, ritmo mais cauteloso.', config: { stake: 0.5, gale_count: 2, gale_multiplier: 2, cycle_count: 1, cycle_multiplier: 1.5, stop_win: 20, stop_loss: 30 } },
  { id: 'moderado', title: 'Moderado', badge: 'RECOMENDADO' as string | null, desc: 'Equilíbrio entre ritmo e segurança.', config: { stake: 1, gale_count: 3, gale_multiplier: 2, cycle_count: 2, cycle_multiplier: 2, stop_win: 50, stop_loss: 80 } },
  { id: 'agressivo', title: 'Agressivo', badge: null as string | null, desc: 'Entradas maiores, ritmo mais acelerado.', config: { stake: 2, gale_count: 4, gale_multiplier: 2.2, cycle_count: 3, cycle_multiplier: 2.5, stop_win: 120, stop_loss: 200 } },
] as const;

function GuidedRiskPresetPanel({ config, onChange, disabled }: { config: AutomatoConfig; onChange: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void; disabled?: boolean }) {
  const [selected, setSelected] = useState<(typeof RISK_PRESETS)[number]['id']>(
    () => RISK_PRESETS.find((preset) => preset.config.stake === config.stake)?.id ?? 'moderado',
  );
  const apply = (preset: (typeof RISK_PRESETS)[number]) => {
    setSelected(preset.id);
    (Object.entries(preset.config) as [keyof AutomatoConfig, number][]).forEach(([key, value]) => onChange(key, value as never));
  };
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Perfil de risco">
      {RISK_PRESETS.map((preset) => {
        const active = selected === preset.id;
        return <button key={preset.id} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => apply(preset)}
          className={cn('relative rounded-[var(--radius-card)] p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50', active ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-surface hover:bg-surface-muted/70')}>
          {active && <CheckCircle2 className="absolute right-3 top-3 h-4 w-4 text-primary" aria-hidden />}
          {preset.badge && <span className="inline-block rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">{preset.badge}</span>}
          <span className={cn('mt-2 block font-display text-base font-semibold', active && 'text-primary')}>{preset.title}</span>
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{preset.desc}</span>
        </button>;
      })}
    </div>
    {disabled && <p className="text-xs text-warning">Desligue o sistema Demo para alterar os valores.</p>}
    <p className="text-xs text-muted-foreground">Dá para ajustar isso quando quiser, depois.</p>
    <details className="group border-t border-border/60 pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-primary"><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />Ajustar manualmente</summary>
      <div className="mt-3"><GuidedManagementSteps config={config} onChange={onChange} disabled={disabled} /></div>
    </details>
  </div>;
}

// Versão escura/verde da tela de Gestão da aba padrão do /light — mesmos presets (RISK_PRESETS)
// e mesmo onChange de gestão, só a casca visual muda; sem o "Ajustar manualmente" avançado
// (fica reservado ao Modo completo).
function LightRiskPresetPanel({ config, onChange, disabled, saving, onSave, licensed, onOpenPlans }: { config: AutomatoConfig; onChange: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void; disabled?: boolean; saving?: boolean; onSave: () => void; licensed?: boolean; onOpenPlans?: () => void }) {
  const [selected, setSelected] = useState<(typeof RISK_PRESETS)[number]['id'] | 'avancada'>(() => {
    if (config.management_mode === 'real_loss_recovery' || config.zero_protection || config.direct_enabled) return 'avancada';
    return RISK_PRESETS.find((preset) => preset.config.stake === config.stake)?.id ?? 'moderado';
  });
  const apply = (preset: (typeof RISK_PRESETS)[number]) => {
    setSelected(preset.id);
    (Object.entries(preset.config) as [keyof AutomatoConfig, number][]).forEach(([key, value]) => onChange(key, value as never));
  };
  // Funções avançadas (recuperação por prejuízo real, proteção no zero, aposta direta...) ficam
  // visíveis e navegáveis para qualquer usuário; só a ativação em si exige o plano. Ao tocar numa
  // função que o tier não cobre, abre o gate de conversão (explicação + CTA) em vez de pular pra planos.
  const gate = useUpgradeGate();
  const guardedChange = <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => {
    const isRecovery = key === 'management_mode' && String(value) === 'real_loss_recovery';
    const cap = isRecovery ? 'recovery_real_loss' : 'management_advanced';
    const label = isRecovery ? 'Recuperação por prejuízo real' : 'Gestão avançada';
    if (!gate.guard(cap, label)) return;
    onChange(key, value);
  };
  return <div className="space-y-3">
    <div className="flex flex-col gap-2" role="radiogroup" aria-label="Perfil de risco">
      {RISK_PRESETS.map((preset) => {
        const active = selected === preset.id;
        return <button key={preset.id} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => apply(preset)}
          className="relative flex w-full items-start gap-3 rounded-2xl p-4 text-left transition-colors"
          style={{ border: active ? '1px solid rgba(0,230,118,0.4)' : '1px solid rgba(255,255,255,0.07)', background: active ? 'rgba(0,230,118,0.08)' : 'rgba(255,255,255,0.03)' }}>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold" style={active ? { color: '#00e676' } : undefined}>{preset.title}</span>
              {preset.badge && <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium leading-none" style={{ background: 'rgba(0,230,118,0.12)', color: '#00e676' }}>{preset.badge}</span>}
            </div>
            <p className="mt-1 text-xs leading-5" style={{ color: 'rgba(255,255,255,0.5)' }}>{preset.desc}</p>
          </div>
          {active && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#00e676' }} aria-hidden />}
        </button>;
      })}
      <button type="button" role="radio" aria-checked={selected === 'avancada'} disabled={disabled} onClick={() => setSelected('avancada')}
        className="relative flex w-full items-start gap-3 rounded-2xl p-4 text-left transition-colors"
        style={{ border: selected === 'avancada' ? '1px solid rgba(0,230,118,0.4)' : '1px solid rgba(255,255,255,0.07)', background: selected === 'avancada' ? 'rgba(0,230,118,0.08)' : 'rgba(255,255,255,0.03)' }}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold" style={selected === 'avancada' ? { color: '#00e676' } : undefined}>Gestão Avançada</span>
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-none" style={{ background: licensed ? 'rgba(0,230,118,0.12)' : 'rgba(255,255,255,0.08)', color: licensed ? '#00e676' : 'rgba(255,255,255,0.55)' }}>
              {!licensed && <LockKeyhole className="h-2.5 w-2.5 shrink-0" />}{licensed ? 'DISPONÍVEL' : 'ASSINANTES'}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5" style={{ color: 'rgba(255,255,255,0.5)' }}>Recuperação por prejuízo real, aposta direta, proteção no zero e mais.</p>
        </div>
        {selected === 'avancada' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#00e676' }} aria-hidden />}
      </button>
    </div>
    {disabled && <p className="text-xs text-warning">Desligue o sistema Demo para alterar os valores.</p>}

    {selected === 'avancada' && <AdvancedManagementPanel config={config} onChange={guardedChange} licensed={!!licensed} onOpenPlans={onOpenPlans} />}

    <details className="group rounded-2xl border p-4" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)' }}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold" style={{ color: '#00e676' }}>
        Ajustar manualmente
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {GUIDED_MANAGEMENT_STEPS.map((item) => <LightNumberField key={item.key} label={item.title} help={item.help} step={item.step} min={item.min} max={item.max} disabled={disabled}
          value={Number(config[item.key] ?? 0)} onChange={(v) => onChange(item.key, ('int' in item ? Math.round(v) : Math.round(v * 100) / 100) as never)} />)}
      </div>
    </details>

    <Button size="sm" className="w-full sm:w-auto" disabled={disabled || saving} onClick={onSave}>{saving ? 'Salvando…' : 'Salvar gestão'}</Button>
  </div>;
}

/** "?" clicável com a explicação da função — para que qualquer usuário possa entender antes de decidir assinar. */
function HelpDot({ text }: { text: string }) {
  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" aria-label="O que essa função faz" onClick={(e) => e.stopPropagation()}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
        style={{ background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)' }}>
        <HelpCircle className="h-3 w-3" />
      </button>
    </PopoverTrigger>
    <PopoverContent className="w-64 border text-xs leading-5" style={{ background: '#0d1510', borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.8)' }} onClick={(e) => e.stopPropagation()}>
      {text}
    </PopoverContent>
  </Popover>;
}

function LightSwitchRow({ label, help, checked, onCheckedChange }: { label: string; help: string; checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return <div className="flex items-center justify-between gap-3 py-1.5">
    <span className="flex min-w-0 items-center gap-1.5 text-sm" style={{ color: 'rgba(255,255,255,0.85)' }}>{label} <HelpDot text={help} /></span>
    <Switch checked={checked} onCheckedChange={onCheckedChange} />
  </div>;
}

function LightSegmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
    {options.map((opt) => {
      const active = value === opt.id;
      return <button key={opt.id} type="button" onClick={() => onChange(opt.id)}
        className="rounded-lg px-3 py-2 text-xs font-semibold transition-colors"
        style={{ border: active ? '1px solid rgba(0,230,118,0.4)' : '1px solid rgba(255,255,255,0.07)', background: active ? 'rgba(0,230,118,0.1)' : 'rgba(255,255,255,0.03)', color: active ? '#00e676' : 'rgba(255,255,255,0.6)' }}>
        {opt.label}
      </button>;
    })}
  </div>;
}

/** Painel de gestão avançada do /light: expõe management_mode/recovery_*, zero_protection,
 * direct_* e stop_limit_unit já existentes no produto completo, com explicação em cada função.
 * Todo mundo pode abrir e explorar; onChange chega aqui já "guarded" (bloqueia sem assinatura). */
function AdvancedManagementPanel({ config, onChange, licensed, onOpenPlans }: { config: AutomatoConfig; onChange: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void; licensed: boolean; onOpenPlans?: () => void }) {
  const mode = config.management_mode ?? 'fixed_multiplier';
  const recovery = mode === 'real_loss_recovery';
  const border = { borderColor: 'rgba(255,255,255,0.07)' };
  return <div className="space-y-5 rounded-2xl border p-4" style={{ borderColor: 'rgba(0,230,118,0.18)', background: 'rgba(0,230,118,0.03)' }}>
    {!licensed && (
      <button type="button" onClick={onOpenPlans} disabled={!onOpenPlans}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors"
        style={{ background: 'rgba(201,162,39,0.1)', border: '1px solid rgba(201,162,39,0.3)', color: 'rgba(255,255,255,0.75)' }}>
        <LockKeyhole className="h-3.5 w-3.5 shrink-0" style={{ color: '#c9a227' }} />
        <span className="flex-1">Dá pra ver e navegar em tudo aqui. Pra ativar, é preciso assinatura ativa.</span>
        <span className="shrink-0 whitespace-nowrap text-[11px] font-extrabold" style={{ color: '#c9a227' }}>Ver planos</span>
      </button>
    )}

    <div>
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#00e676' }}>Modo de gestão</span>
        <HelpDot text="Multiplicador fixo: cada gale e cada ciclo aumenta a ficha por um número fixo que você define. Recuperação por prejuízo real: a cada entrada, o sistema calcula a ficha necessária para recuperar exatamente o que já foi perdido (considerando o payout da aposta), em vez de usar uma tabela fixa." />
      </div>
      <LightSegmented value={mode} onChange={(v) => onChange('management_mode', v as never)}
        options={[{ id: 'fixed_multiplier' as const, label: 'Multiplicador fixo' }, { id: 'real_loss_recovery' as const, label: 'Recuperação por prejuízo real' }]} />
      {recovery && <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <LightNumberField label="Meta de lucro" help="Lucro extra, além de recuperar o prejuízo, que o cálculo tenta garantir na próxima vitória." step={1} min={0} value={Number(config.recovery_target_profit ?? 0)} onChange={(v) => onChange('recovery_target_profit', v)} />
          <LightNumberField label="Parcelas de recuperação" help="Em quantas vitórias futuras dividir a recuperação do prejuízo. 1 = recupera tudo já na próxima vitória." step={1} min={1} max={50} value={Number(config.recovery_installments ?? 1)} onChange={(v) => onChange('recovery_installments', Math.round(v))} />
        </div>
        <LightSwitchRow label="Dividir prejuízo em partes iguais" help="Ignora a ficha e a meta de lucro: divide o prejuízo acumulado em partes iguais, usando apenas o payout da aposta." checked={!!config.recovery_equal_split} onCheckedChange={(v) => onChange('recovery_equal_split', v)} />
        <LightSwitchRow label="Multiplicador automático" help="Calcula o multiplicador do gale a partir do payout da própria aposta, em vez do multiplicador de gale configurado manualmente." checked={!!config.recovery_auto_multiplier} onCheckedChange={(v) => onChange('recovery_auto_multiplier', v)} />
        <LightSwitchRow label="Manter recuperação anterior ao perder de novo" help="Enquanto o prejuízo anterior ainda não foi quitado: desligado (padrão) soma cada nova derrota ao prejuízo pendente, aumentando o total a recuperar. Ligado, uma nova derrota não aumenta o prejuízo acumulado — só consome uma parcela, mantendo o valor de antes." checked={config.recovery_loss_mode === 'manter'} onCheckedChange={(v) => onChange('recovery_loss_mode', v ? 'manter' : 'somar')} />
        <div className="border-t pt-3" style={border}>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#00e676' }}>Gale e ciclo só durante a recuperação</span>
            <HelpDot text="Opcional. Enquanto não há prejuízo a recuperar, a estratégia usa o gale_count/cycle_count normais (acima, em Tentativas/Ciclos). Assim que a recuperação por prejuízo real entra em ação (carry negativo ou parcela pendente), as entradas passam a usar estes valores aqui em vez dos normais — útil pra dar mais proteção justamente nas entradas que já estão tentando recuperar um prejuízo. Deixe em 0 para não usar (mantém o gale/ciclo normal também durante a recuperação)." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LightNumberField label="Gales na recuperação" help="0 = usar a quantidade de gales normal da estratégia também durante a recuperação." step={1} min={0} max={50} value={Number(config.recovery_gale_count ?? 0)} onChange={(v) => onChange('recovery_gale_count', v > 0 ? Math.round(v) : null)} />
            <LightNumberField label="Multiplicador do gale na recuperação" help="Só vale se 'Gales na recuperação' acima for maior que 0." step={0.01} min={1} value={Number(config.recovery_gale_multiplier ?? config.gale_multiplier ?? 2)} onChange={(v) => onChange('recovery_gale_multiplier', v)} />
            <LightNumberField label="Ciclos na recuperação" help="0 = usar a quantidade de ciclos normal da estratégia também durante a recuperação." step={1} min={0} max={50} value={Number(config.recovery_cycle_count ?? 0)} onChange={(v) => onChange('recovery_cycle_count', v > 0 ? Math.round(v) : null)} />
            <LightNumberField label="Multiplicador do ciclo na recuperação" help="Só vale se 'Ciclos na recuperação' acima for maior que 0." step={0.01} min={1} value={Number(config.recovery_cycle_multiplier ?? config.cycle_multiplier ?? 2)} onChange={(v) => onChange('recovery_cycle_multiplier', v)} />
          </div>
        </div>
      </div>}
    </div>

    <div className="border-t pt-4" style={border}>
      <LightSwitchRow label="Proteção no zero" help="Faz, em toda entrada, uma aposta extra no 0 (ou 00), pra não perder tudo se a bola cair lá." checked={!!config.zero_protection} onCheckedChange={(v) => onChange('zero_protection', v)} />
      {config.zero_protection && <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <LightNumberField label="Ficha no zero" help="Se deixar em 0, usa 10% da ficha da entrada automaticamente." step={0.1} min={0} value={Number(config.zero_stake ?? 0)} onChange={(v) => onChange('zero_stake', v)} />
        <LightNumberField label="Multiplicador gale (zero)" step={0.01} min={1} value={Number(config.zero_gale_multiplier ?? 2)} onChange={(v) => onChange('zero_gale_multiplier', v)} />
        <LightNumberField label="Multiplicador ciclo (zero)" step={0.01} min={1} value={Number(config.zero_cycle_multiplier ?? 2)} onChange={(v) => onChange('zero_cycle_multiplier', v)} />
      </div>}
    </div>

    <div className="border-t pt-4" style={border}>
      <LightSwitchRow label="Aposta direta" help="Depois que o padrão de entrada termina, continua apostando rodada após rodada, sem esperar um novo sinal, até um dos limites abaixo." checked={!!config.direct_enabled} onCheckedChange={(v) => onChange('direct_enabled', v)} />
      {config.direct_enabled && <div className="mt-3 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <LightNumberField label="Rodadas" help="Quantas rodadas seguidas apostar." step={1} min={1} value={Number(config.direct_rounds ?? 0)} onChange={(v) => onChange('direct_rounds', Math.round(v))} />
          <LightNumberField label="Stop win" help="Para a série ao atingir esse lucro." step={1} min={0} value={Number(config.direct_stop_wins ?? 0)} onChange={(v) => onChange('direct_stop_wins', Math.round(v))} />
          <LightNumberField label="Stop loss" help="Para a série ao atingir esse prejuízo." step={1} min={0} value={Number(config.direct_stop_losses ?? 0)} onChange={(v) => onChange('direct_stop_losses', Math.round(v))} />
        </div>
        <LightSwitchRow label="Continuar após WIN no negativo" help="Um WIN estratégico que ainda fecha com saldo negativo não conta como derrota para interromper a Aposta Direta." checked={!!config.direct_continue_on_strategic_win_negative_pnl} onCheckedChange={(v) => onChange('direct_continue_on_strategic_win_negative_pnl', v)} />
      </div>}
    </div>

    <div className="border-t pt-4" style={border}>
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#00e676' }}>Stop Win / Stop Loss em</span>
        <HelpDot text="Valor: Stop Win e Stop Loss são valores fixos em reais. Percentual: são calculados como porcentagem da banca no início da sessão." />
      </div>
      <LightSegmented value={config.stop_limit_unit ?? 'value'} onChange={(v) => onChange('stop_limit_unit', v as never)}
        options={[{ id: 'value' as const, label: 'Valor (R$)' }, { id: 'percent' as const, label: 'Percentual (%)' }]} />
    </div>

    <div className="border-t pt-4" style={border}>
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#00e676' }}>Máximo por rodada</span>
        <HelpDot text="Limite de quanto pode ser apostado no total (somando gales e ciclos) em uma única rodada. Deixe em 0 para não ter limite." />
      </div>
      <LightNumberField label="Máximo por rodada (R$)" step={1} min={0} value={Number(config.max_per_round ?? 0)} onChange={(v) => onChange('max_per_round', v)} />
    </div>
  </div>;
}

// Campo numérico escuro reutilizado pelos ajustes manuais de gestão do /light
// (ficha, gales, ciclos, stops) — mesmos limites/passo da versão guiada do
// produto completo (GUIDED_MANAGEMENT_STEPS), só com a casca escura/verde.
function LightNumberField({ label, help, value, onChange, step = 1, min = 0, max = 100000, disabled }: {
  label: string; help?: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; disabled?: boolean;
}) {
  return <div className="min-w-0">
    <label className="mb-1.5 block text-xs font-medium" style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</label>
    <input type="number" inputMode="decimal" min={min} max={max} step={step} disabled={disabled} value={Number.isFinite(value) ? value : min}
      onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || 0)))}
      className="h-11 w-full rounded-lg border-0 bg-black/40 px-3 font-mono text-sm text-white outline-none focus:ring-1 focus:ring-[#00e676]/50 disabled:opacity-50" />
    {help && <p className="mt-1 text-[11px] leading-snug" style={{ color: 'rgba(255,255,255,0.35)' }}>{help}</p>}
  </div>;
}

function GuidedManagementSteps({ config, onChange, disabled }: { config: AutomatoConfig; onChange: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void; disabled?: boolean }) {
  const [index, setIndex] = useState(0);
  const item = GUIDED_MANAGEMENT_STEPS[index];
  const value = Number(config[item.key] ?? 0);
  return <div className="rounded-md border border-border bg-card p-4">
    <div className="flex gap-1" aria-label="Etapas da gestão">{GUIDED_MANAGEMENT_STEPS.map((s, i) => <button key={s.key} type="button" aria-label={s.title} onClick={() => setIndex(i)} className={cn('h-1.5 flex-1 rounded-full', i <= index ? 'bg-primary' : 'bg-muted')} />)}</div>
    <p className="mt-3 text-xs font-semibold uppercase text-primary">Etapa {index + 1} de {GUIDED_MANAGEMENT_STEPS.length}</p>
    <h3 className="mt-1 font-display text-lg font-semibold">{item.title}</h3>
    <p className="mt-1 text-sm text-muted-foreground">{item.help}</p>
    <div className="mt-3"><MoneyField label={item.title} step={item.step} min={item.min} max={item.max} value={value} disabled={disabled} onChange={(v) => onChange(item.key, ('int' in item ? Math.round(v) : Math.round(v * 100) / 100) as never)} /></div>
    <div className="mt-4 flex justify-between gap-2"><Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft />Anterior</Button><Button type="button" variant="outline" size="sm" disabled={index === GUIDED_MANAGEMENT_STEPS.length - 1} onClick={() => setIndex(index + 1)}>Próxima<ArrowRight /></Button></div>
  </div>;
}

function ItemChips({ title, color, items, sequence = false, onRemove, onClear }: { title: string; color: 'primary' | 'secondary'; items: StrategyItem[]; sequence?: boolean; onRemove: (index: number) => void; onClear: () => void }) {
  return <div className="mt-5"><div className="flex items-center justify-between"><p className={cn('text-sm font-semibold', color === 'primary' ? 'text-primary' : 'text-secondary')}>{title}</p>{items.length > 0 && <Button variant="ghost" size="sm" onClick={onClear}><Trash2 />Limpar</Button>}</div>{items.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Clique na mesa para adicionar.</p> : <div className="mt-3 flex flex-wrap gap-2">{items.map((item, index) => <div key={`${item.key}-${index}`} className={cn('flex items-center gap-1 rounded-full pl-3 text-xs font-medium', color === 'primary' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary')}>{sequence && <strong className="text-primary">{index + 1}.</strong>}<span>{item.label}</span><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onRemove(index)} aria-label={`Remover ${item.label}`}><X className="h-3.5 w-3.5" /></Button></div>)}</div>}</div>;
}

function limitLabel(value: number, unit?: string | null) {
  if (!value) return 'Desativado';
  return unit === 'percent' ? `${value.toLocaleString('pt-BR')}% da banca` : formatBRL(value);
}

function BetTargetSelector({ value, onChange }: { value: BetTargetType; onChange: (value: BetTargetType) => void }) {
  return <div className="inline-grid w-full max-w-md grid-cols-3 gap-1 rounded-full bg-surface p-1" aria-label="Tipo de aposta"><Button type="button" variant={value === 'outside' ? 'default' : 'ghost'} onClick={() => onChange('outside')} className="min-h-10 rounded-full whitespace-normal text-xs sm:text-sm">Externas</Button><Button type="button" variant={value === 'exact_numbers' ? 'default' : 'ghost'} onClick={() => onChange('exact_numbers')} className="min-h-10 rounded-full whitespace-normal text-xs sm:text-sm">Números</Button><Button type="button" variant={value === 'mixed' ? 'default' : 'ghost'} onClick={() => onChange('mixed')} className="min-h-10 rounded-full whitespace-normal text-xs sm:text-sm">Combinar</Button></div>;
}

function TablePicker({ tables, loading, selected, onChange, color }: { tables: ReturnType<typeof useRoletaTables>['tables']; loading: boolean; selected: string[]; onChange: (names: string[]) => void; color: 'primary' | 'secondary' }) {
  const allNames = tables.map((table) => table.roleta);
  return <div className="mt-4">{loading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : tables.length === 0 ? <p className="border border-warning/35 bg-warning/10 p-3 text-sm text-warning">As mesas estão sendo confirmadas. Tente novamente em instantes.</p> : <><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{selected.length} de {tables.length} selecionadas</p><div className="flex gap-1"><Button type="button" variant="ghost" size="sm" className="h-8 px-3 text-xs" disabled={selected.length === tables.length} onClick={() => onChange(allNames)}>Selecionar todas</Button><Button type="button" variant="ghost" size="sm" className="h-8 px-3 text-xs" disabled={selected.length === 0} onClick={() => onChange([])}>Limpar seleção</Button></div></div><div className="grid gap-2 sm:grid-cols-2">{tables.map((table) => { const checked = selected.includes(table.roleta); return <Button key={table.id ?? table.roleta} type="button" variant="outline" aria-pressed={checked} onClick={() => onChange(checked ? selected.filter((name) => name !== table.roleta) : [...selected, table.roleta])} className={cn('h-auto justify-start rounded-xl border-transparent bg-surface-muted/50 px-4 py-3 text-left hover:bg-surface-muted', checked && (color === 'primary' ? 'bg-primary/10 text-primary ring-1 ring-primary/30 hover:bg-primary/10' : 'bg-secondary/10 text-secondary ring-1 ring-secondary/30 hover:bg-secondary/10'))}><span className={cn('mr-2 h-2 w-2 rounded-full', checked ? color === 'primary' ? 'bg-primary' : 'bg-secondary' : 'bg-muted-foreground')} /><span className="truncate text-sm">{friendlyTableName(table.roleta)}</span></Button>; })}</div></>}</div>;
}
