import { useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { friendlyTableName } from '@/lib/automatoFormat';
import { MIN_ROUNDS, NEURAL_TABLES, netUnits, PAIRS, WINDOW, type Score } from '@/lib/neuralRouletteData';
import type { ExperimentResult, NeuralMessage } from '@/lib/neuralRouletteExperiment';

const count = (n: number) => n.toLocaleString('pt-BR');
const pct = (n: number) => (100*n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const date = (n: number | string) => new Date(n).toLocaleString('pt-BR');
function Metric({ title, score }: { title:string; score:Score }) {
  return <div className="rounded-xl bg-surface-muted p-3"><h4 className="text-sm font-semibold">{title}</h4>
    <p className="mt-1 text-xl font-semibold tabular-nums">{score.bets ? pct(score.wins/score.bets) : '—'}</p>
    <p className="text-xs text-muted-foreground">{count(score.wins)} acertos em {count(score.bets)} entradas · cobertura {pct(score.bets/score.opportunities)}</p>
    <p className="mt-1 text-xs">Resultado simulado: {netUnits(score)>0?'+':''}{count(netUnits(score))} unidades</p>
  </div>;
}
function Report({ r }: { r:Extract<ExperimentResult,{state:'tested'}> }) {
  return <div className="space-y-3">
    <p className="text-sm"><strong>Teste em {count(r.neural.opportunities)} giros não usados no ajuste</strong><br/><span className="text-xs text-muted-foreground">{date(r.from)} a {date(r.to)} · treino: {count(r.trainSize)} · validação: {count(r.valSize)}</span></p>
    <div className="grid gap-2 sm:grid-cols-2"><Metric title="Rede neural · primeira entrada" score={r.neural}/><Metric title="Referência por ausência · primeira entrada" score={r.reference}/></div>
    <p className="text-xs text-muted-foreground">Referência: {PAIRS[r.ref.pair]}, após {r.ref.length} giro(s) de ausência. Chance teórica por par: 64,9%. Sem gale, com uma unidade por grupo, é preciso superar 66,7% para ter saldo positivo no pagamento padrão.</p>
    <div className="rounded-xl border p-3 text-sm"><strong>Decisão no fim da amostra: {r.nextPair < 0 ? 'Não entrar' : PAIRS[r.nextPair]}</strong><p className="mt-1 text-xs text-muted-foreground">{r.supported ? `O teste passou nos critérios históricos. A rede só indica um par quando a estimativa supera ${pct(r.threshold)}.` : 'A amostra não demonstrou vantagem suficiente. Nenhum padrão foi liberado.'} Esta leitura é histórica, não um sinal ao vivo.</p></div>
    <details className="text-xs text-muted-foreground"><summary className="cursor-pointer font-semibold">Ver critérios e últimas sequências do teste</summary>
      <p className="my-2">Cada previsão usa os oito giros anteriores. O corte é escolhido na validação; o teste final não altera a rede. Exigimos pelo menos 100 entradas e saldo positivo na validação, 100 no teste, limite inferior de Wilson (95%) acima de 66,7%, saldo positivo com ≥30 entradas em cada metade do teste e acerto maior que a referência (≥20 entradas).</p>
      {r.samples.length ? <ul className="space-y-1">{r.samples.map(s=><li key={s.at}>{s.x.join(' · ')} → {PAIRS[s.pair]} · saiu {s.outcome} ({s.hit?'acerto':'perda'})</li>)}</ul> : <p>Nenhuma sequência passou pelo corte no teste.</p>}
    </details>
  </div>;
}
export function NeuralRouletteLab() {
  const [table,setTable]=useState<string>(NEURAL_TABLES[0]);
  const [result,setResult]=useState<ExperimentResult|null>(null);
  const [phase,setPhase]=useState('');
  const [error,setError]=useState('');
  const active=useRef<{abort:AbortController; worker?:Worker} | null>(null);
  function cancel() { active.current?.abort.abort(); active.current?.worker?.terminate(); active.current=null; }
  useEffect(()=>()=>cancel(),[]);
  async function run() {
    cancel(); const job:{abort:AbortController; worker?:Worker}={abort:new AbortController()}; active.current=job;
    setResult(null); setError(''); setPhase('Consultando os giros da mesa…');
    const finish=(message='')=>{ if(active.current!==job) return; cancel(); setPhase(''); setError(message); };
    try {
      const {data,error:dbError}=await supabase.rpc('read_roleta_neural_sample',{p_table:table}).abortSignal(job.abort.signal);
      if(active.current!==job) return;
      if(dbError || !Array.isArray(data)) { finish('Não foi possível ler o histórico. Verifique sua sessão e tente novamente.'); return; }
      setPhase('Preparando as sequências e treinando a rede…');
      const worker=new Worker(new URL('../../lib/neuralRoulette.worker.ts',import.meta.url),{type:'module'}); job.worker=worker;
      worker.onerror=()=>finish('O teste foi interrompido. Tente novamente.');
      worker.onmessage=({data:m}:MessageEvent<NeuralMessage>)=>{
        if(active.current!==job) return;
        if('epoch' in m) setPhase(`Treinando a rede · etapa ${m.epoch}/5`);
        else if('error' in m) finish(m.error);
        else { setResult(m.result); finish(); }
      };
      worker.postMessage(data);
    } catch { finish('Não foi possível concluir a análise nesta sessão.'); }
  }
  return <section className="mt-3 space-y-4 rounded-[var(--radius-card)] bg-surface p-5 sm:p-7">
    <div className="flex items-center gap-2"><FlaskConical className="h-5 w-5 shrink-0 text-primary"/><h2 className="font-display text-lg font-semibold">Laboratório neural</h2><span className="rounded-full bg-surface-muted px-2 py-1 text-[11px]">Demo</span></div>
    <p className="text-sm text-muted-foreground">No Demo, o gerador automático usa uma rede GRU quando você seleciona apenas 2 dúzias, 2 colunas ou ambos os tipos. Ele pode não criar nenhuma estratégia: um padrão precisa passar no teste de primeira entrada, sem gale, em giros separados do treino. Os outros tipos e o Real continuam no motor estatístico. A análise manual abaixo é um experimento separado e não gera apostas.</p>
    <div className="flex flex-wrap items-end gap-2"><label className="flex flex-col gap-1 text-xs text-muted-foreground">Mesa do teste<select className="rounded-md border bg-background px-3 py-2 text-sm text-foreground" value={table} onChange={e=>{cancel();setTable(e.target.value);setPhase('');setResult(null);setError('');}}>{NEURAL_TABLES.map(t=><option key={t} value={t}>{friendlyTableName(t)}</option>)}</select></label>
      <Button type="button" variant="secondary" disabled={!!phase} onClick={()=>void run()}>{result?'Atualizar teste':'Analisar histórico'}</Button>
      {phase && <Button type="button" variant="ghost" onClick={()=>{cancel();setPhase('');}}>Cancelar</Button>}
    </div>
    <div aria-live="polite" aria-busy={!!phase}>
      {phase && <p className="text-sm text-muted-foreground">{phase}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!phase && !result && !error && <p className="text-xs text-muted-foreground">A coleta é automática. A análise começa a partir de {count(MIN_ROUNDS)} rodadas únicas por mesa. Os primeiros {WINDOW} giros dão contexto à primeira previsão.</p>}
      {result?.state==='collecting' && <div className="rounded-xl bg-surface-muted p-4"><p className="text-sm font-semibold">Coletando histórico · não entrar</p><p className="mt-1 text-xs text-muted-foreground">{count(result.total)} rodadas únicas coletadas (mínimo: {count(MIN_ROUNDS)}). Sequências válidas: {count(result.usable)} de {count(MIN_ROUNDS-WINDOW)} necessárias. Lacunas no histórico podem exigir mais giros. {result.lastAt && `Último giro: ${date(result.lastAt)}.`}</p><progress className="mt-2 w-full accent-primary" value={result.usable} max={MIN_ROUNDS-WINDOW} aria-label="Sequências válidas para o teste neural"/></div>}
      {result?.state==='tested' && <Report r={result}/>}
    </div>
  </section>;
}
