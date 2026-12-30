import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, GraduationCap, Play } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { listLessons, media, lessonDuration, type Lesson } from '@/lib/academy';
import { AcademyPlayer } from './AcademyPlayer';
import { AcademyFeature, AcademyTrack, catalogItem, numberLabel, tracks, type CatalogItem } from './AcademyCatalog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

export function AcademyClassroom({ userId }: { userId: string }) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [completed, setCompleted] = useState<string[]>([]);
  const [active, setActive] = useState<CatalogItem | null>(null);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [saveError, setSaveError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let current = true;
    setStatus('loading');
    (async () => {
      const [rows, progress] = await Promise.all([listLessons(true), supabase.from('academy_completions').select('lesson_id').eq('user_id', userId)]);
      if (progress.error) throw progress.error;
      if (!current) return;
      setLessons(rows);
      setCompleted((progress.data ?? []).map(row => row.lesson_id));
      setStatus('ready');
      const paths = rows.flatMap(row => row.cover_path ? [row.cover_path] : []);
      if (paths.length) {
        try {
          const { data } = await media.createSignedUrls(paths, 3600);
          if (current && data) setCovers(Object.fromEntries(data.filter(x => x.path && x.signedUrl).map(x => [x.path, x.signedUrl])));
        } catch { /* Keep the illustrated covers when storage is unavailable. */ }
      }
    })().catch(() => { if (current) setStatus('error'); });
    return () => { current = false; };
  }, [userId, retry]);

  async function complete(id: string) {
    if (completed.includes(id)) return;
    try {
      const { error } = await supabase.from('academy_completions').insert({ user_id: userId, lesson_id: id });
      if (error && error.code !== '23505') throw error;
      setCompleted(prev => prev.includes(id) ? prev : [...prev, id]);
      setSaveError(prev => prev === id ? '' : prev);
    } catch { setSaveError(id); }
  }

  const items = lessons.map(catalogItem);
  const doneCount = lessons.filter(l => completed.includes(l.id)).length;
  const pct = lessons.length ? Math.round(doneCount * 100 / lessons.length) : 0;
  const featured = items.find(item => !completed.includes(item.lesson.id)) ?? items[0];
  const action = doneCount === lessons.length ? 'Rever curso' : doneCount ? 'Continuar curso' : 'Começar curso';
  const next = active && items[active.index + 1];
  const onPlay = (item: CatalogItem) => {
    if (!active && document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setActive(item);
    if (dialog.current) dialog.current.scrollTop = 0;
  };

  return <section className="mx-auto max-w-7xl space-y-6 pb-8">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-300"><GraduationCap size={18} /> Formação · Roleta</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">OperAI Academy</h1>
      </div>
      {featured && <div className="w-full sm:w-64">
        <p className="mb-2 flex justify-between text-sm text-muted-foreground" aria-live="polite">{doneCount} de {lessons.length} aulas concluídas <strong className="text-blue-300">{pct}%</strong></p>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Progresso do curso" aria-valuenow={pct}>
          <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>}
    </header>
    {status === 'loading' ? <p role="status">Carregando videoaulas…</p> : status === 'error' ? <div role="alert" className="space-y-3"><p>Não foi possível carregar as aulas.</p><Button onClick={() => setRetry(n => n + 1)}>Tentar novamente</Button></div> : !featured ? <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center"><Play className="mx-auto mb-3 text-primary" /><h2 className="font-display text-xl font-semibold">Nenhuma aula publicada ainda</h2><p className="mt-2 text-sm text-muted-foreground">As videoaulas aparecerão aqui quando a equipe publicar o conteúdo.</p></div> :
      <div className="space-y-8">
        <AcademyFeature item={featured} action={action} covers={covers} onPlay={onPlay} />
        {tracks.map((name, i) => <AcademyTrack key={name} items={items.filter(item => item.track === i)} completed={completed} covers={covers} onPlay={onPlay} />)}
      </div>}
    <Dialog open={!!active} onOpenChange={open => { if (!open) setActive(null); }}>
      {active && <DialogContent ref={dialog} aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus({ preventScroll: true }); }} className="roleta-theme max-w-4xl rounded-2xl border-white/10 bg-background text-foreground sm:rounded-2xl">
        <button type="button" onClick={() => setActive(null)} className="flex w-fit items-center gap-2 text-sm text-blue-300 hover:text-white"><ArrowLeft size={16} /> Voltar ao catálogo</button>
        <AcademyPlayer key={active.lesson.id} path={active.lesson.video_path} title={active.title} poster={covers[active.lesson.cover_path ?? '']} onEnded={() => void complete(active.lesson.id)} autoPlay />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-blue-300">Aula {numberLabel(active.index + 1)} · {lessonDuration(active.lesson.duration_seconds)}</span>
          {completed.includes(active.lesson.id) && <span role="status" className="flex items-center gap-1 text-emerald-300"><CheckCircle2 size={16} /> Aula concluída</span>}
        </div>
        <DialogTitle className="font-display text-2xl">{active.title}</DialogTitle>
        {active.lesson.summary && <p className="whitespace-pre-line break-words text-muted-foreground">{active.lesson.summary}</p>}
        {saveError === active.lesson.id && <div role="alert" className="text-sm">Não foi possível salvar a conclusão. <button className="underline" onClick={() => void complete(active.lesson.id)}>Tentar novamente</button></div>}
        {active.lesson.explanation && <div className="border-t border-border pt-4"><h3 className="mb-2 font-semibold">Passo a passo</h3><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{active.lesson.explanation}</p></div>}
        <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
          {active.index > 0 && <Button variant="outline" onClick={() => onPlay(items[active.index - 1])}><ArrowLeft size={16} /> Aula anterior</Button>}
          {next ? <Button className="ml-auto" onClick={() => onPlay(next)}>Próxima aula <ArrowRight size={16} /></Button> : <Button onClick={() => setActive(null)}>Voltar ao catálogo</Button>}
        </div>
      </DialogContent>}
    </Dialog>
  </section>;
}
