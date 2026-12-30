import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Loader2, Plus, Trash2, Check, X } from 'lucide-react';
import { toast } from 'sonner';

type Outcome = 'win' | 'loss';

export function SimScriptEditor({
  userId,
  variant,
  onSaved,
}: {
  userId: string;
  variant: 'admin' | 'self';
  onSaved?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [maxGales, setMaxGales] = useState(2);
  const [operations, setOperations] = useState<Outcome[][]>([['win']]);
  const [loop, setLoop] = useState(false);
  const [active, setActive] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [genWins, setGenWins] = useState('5');
  const [genLoss, setGenLoss] = useState('2');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (supabase.from('iautobet_sim_script') as any)
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }: { data: any }) => {
        if (!alive) return;
        if (data) {
          setMaxGales(Number(data.max_gales ?? 2));
          setOperations(
            Array.isArray(data.operations) && data.operations.length
              ? (data.operations as Outcome[][])
              : [['win']],
          );
          setLoop(!!data.loop);
          setActive(!!data.active);
          setCursor(Number(data.cursor ?? 0));
        }
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  // Edição de um estágio: 'win' encerra a operação; 'loss' segue (e abre o próximo gale).
  const setStage = (opIdx: number, stageIdx: number, outcome: Outcome) => {
    setOperations((prev) => {
      const next = prev.map((op) => [...op]);
      const op = next[opIdx];
      if (outcome === 'win') {
        next[opIdx] = [...op.slice(0, stageIdx), 'win'];
      } else {
        op[stageIdx] = 'loss';
        // Se é o último estágio e ainda cabe gale, abre o próximo já como win (op válida).
        if (stageIdx === op.length - 1 && op.length <= maxGales) op.push('win');
        next[opIdx] = op;
      }
      return next;
    });
  };

  const addOperation = () => setOperations((prev) => [...prev, ['win']]);
  const removeOperation = (i: number) => setOperations((prev) => prev.filter((_, idx) => idx !== i));
  // Embaralha (Fisher-Yates) para espalhar wins e losses o mais aleatório possível.
  const shuffle = <T,>(arr: T[]): T[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // Monta as operações a partir de quantos wins e quantos loss completos o usuário quer.
  // Cada win vence num gale aleatório (do inicial até o máximo); cada loss perde o inicial + todos os gales.
  const generateRandom = () => {
    const w = Math.max(0, Math.min(200, Math.floor(Number(genWins) || 0)));
    const l = Math.max(0, Math.min(200, Math.floor(Number(genLoss) || 0)));
    if (w + l === 0) {
      toast.error('Defina ao menos um win ou um loss.');
      return;
    }
    const ops: Outcome[][] = [];
    for (let i = 0; i < w; i++) {
      const gales = Math.floor(Math.random() * (maxGales + 1)); // 0..maxGales losses antes do win
      ops.push([...Array<Outcome>(gales).fill('loss'), 'win']);
    }
    for (let i = 0; i < l; i++) {
      ops.push(Array<Outcome>(maxGales + 1).fill('loss')); // perde o inicial + todos os gales
    }
    setOperations(shuffle(ops));
  };

  // Garante que as operações respeitem o limite de gales ao mudar maxGales.
  useEffect(() => {
    setOperations((prev) =>
      prev.map((op) => {
        if (op.length <= maxGales + 1) return op;
        const trimmed = op.slice(0, maxGales + 1);
        return trimmed;
      }),
    );
  }, [maxGales]);

  const totalEntries = operations.reduce((s, op) => s + op.length, 0);

  const save = async (makeActive: boolean) => {
    setSaving(true);
    const fn = variant === 'admin' ? 'admin_set_sim_script' : 'set_my_sim_script';
    const payload: any = {
      p_operations: operations,
      // O win/loss é derivado automaticamente da estratégia que está operando (a aposta real
      // que o robô faz). A forma da aposta não é mais configurada aqui — enviamos legs vazio.
      p_bet_legs: [],
      p_max_gales: maxGales,
      p_loop: loop,
      p_active: makeActive,
    };
    if (variant === 'admin') payload.p_user = userId;
    const { data, error } = await (supabase as any).rpc(fn, payload);
    setSaving(false);
    if (error || !(data as any)?.ok) {
      const code = error?.message || (data as any)?.error || 'erro';
      if (code.includes('target_not_eligible') || code.includes('forbidden'))
        toast.error('Conta sem permissão para roteiro (precisa ser influencer).');
      else toast.error(`Não foi possível salvar o roteiro (${code}).`);
      return;
    }
    setActive(makeActive);
    setCursor(0);
    toast.success(makeActive ? `Roteiro ativado (${(data as any).entries} entradas).` : 'Roteiro salvo.');
    onSaved?.();
  };

  const stopScript = () => save(false);

  if (loading) {
    return (
      <div className="py-6 text-center text-muted-foreground">
        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {active && (
        <div className="flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
          <span className="text-emerald-500 font-medium">
            Roteiro ativo · entrada {Math.min(cursor + 1, totalEntries)} de {totalEntries}
          </span>
          <Button size="sm" variant="ghost" onClick={stopScript} disabled={saving}>
            Parar
          </Button>
        </div>
      )}

      <div className="rounded-md border border-border/70 bg-surface-muted/30 px-3 py-2">
        <p className="text-[11px] text-muted-foreground">
          Os números de win/loss são definidos automaticamente pela estratégia que está operando: o
          win sai do que a aposta cobre; o loss, de fora dela. Aqui você só define a sequência de
          wins e losses do roteiro.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-xs font-medium text-foreground mb-1">Gales</p>
          <Input
            type="number"
            min={0}
            max={10}
            value={maxGales}
            onChange={(e) => setMaxGales(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
            className="h-8 w-20 text-xs"
          />
        </div>
        <div>
          <p className="text-xs font-medium text-foreground mb-1">Montar automático (aleatório)</p>
          <div className="flex items-end gap-1.5">
            <div>
              <p className="text-[10px] text-muted-foreground mb-0.5">Wins</p>
              <Input value={genWins} onChange={(e) => setGenWins(e.target.value)} className="h-8 w-16 text-xs" inputMode="numeric" />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground mb-0.5">Loss</p>
              <Input value={genLoss} onChange={(e) => setGenLoss(e.target.value)} className="h-8 w-16 text-xs" inputMode="numeric" />
            </div>
            <Button size="sm" variant="outline" onClick={generateRandom}>
              Gerar aleatório
            </Button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch checked={loop} onCheckedChange={setLoop} /> Repetir em loop
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-foreground">
            Operações <span className="text-muted-foreground">({operations.length} · {totalEntries} entradas)</span>
          </p>
          <Button size="sm" variant="outline" onClick={addOperation}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Operação
          </Button>
        </div>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {operations.map((op, opIdx) => (
            <div key={opIdx} className="flex items-start gap-2 rounded-md border border-border/70 p-2">
              <span className="mt-1 w-6 shrink-0 text-xs font-medium text-muted-foreground">#{opIdx + 1}</span>
              <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                {op.map((stage, stageIdx) => (
                  <div key={stageIdx} className="flex items-center gap-1 rounded bg-surface-muted/40 px-1.5 py-1">
                    <span className="text-[10px] text-muted-foreground">
                      {stageIdx === 0 ? 'Inicial' : `Gale ${stageIdx}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStage(opIdx, stageIdx, 'win')}
                      className={
                        'flex h-5 w-5 items-center justify-center rounded ' +
                        (stage === 'win' ? 'bg-emerald-500 text-white' : 'bg-transparent text-muted-foreground hover:bg-emerald-500/20')
                      }
                      aria-label="Win"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStage(opIdx, stageIdx, 'loss')}
                      className={
                        'flex h-5 w-5 items-center justify-center rounded ' +
                        (stage === 'loss' ? 'bg-destructive text-white' : 'bg-transparent text-muted-foreground hover:bg-destructive/20')
                      }
                      aria-label="Loss"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {op[op.length - 1] === 'loss' && op.length === maxGales + 1 && (
                  <Badge variant="secondary" className="text-[10px]">operação perdida</Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeOperation(opIdx)}
                className="mt-0.5 text-muted-foreground hover:text-destructive"
                aria-label="Remover"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button size="sm" variant="outline" disabled={saving || operations.length === 0} onClick={() => save(false)}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
        </Button>
        <Button size="sm" disabled={saving || operations.length === 0} onClick={() => save(true)}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar e ativar'}
        </Button>
      </div>
    </div>
  );
}
