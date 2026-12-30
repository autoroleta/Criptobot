import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { listLessons, lessonDuration, type Lesson } from '@/lib/academy';
import { Button } from '@/components/ui/button';
import { AcademyLessonForm } from './AcademyLessonForm';

export function AcademyAdmin() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [editing, setEditing] = useState<Lesson | 'new' | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    setStatus('loading');
    try { setLessons(await listLessons(false)); setStatus('ready'); }
    catch { setStatus('error'); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  async function toggle(lesson: Lesson) {
    setBusy(true);
    try {
      const { data, error } = await supabase.from('academy_lessons').update({ published: !lesson.published }).eq('id', lesson.id).eq('published', lesson.published).select().single();
      if (error || !data) throw error;
      setLessons(prev => prev.map(l => l.id === data.id ? data : l));
      toast.success(data.published ? 'Aula publicada para os alunos.' : 'Aula retirada do ar. O arquivo foi mantido.');
    } catch { toast.error('Não foi possível confirmar a publicação. Confira a lista e tente novamente.'); void reload(); }
    finally { setBusy(false); }
  }
  if (editing) return <AcademyLessonForm key={editing === 'new' ? 'new' : editing.id} lesson={editing === 'new' ? undefined : editing} nextOrder={lessons.reduce((n, l) => Math.max(n, l.position), 0) + 10} onClose={() => setEditing(null)} onSaved={row => { toast.success(row.published ? 'Aula atualizada.' : 'Rascunho salvo.'); setEditing(null); void reload(); }} />;
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
      <div><p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-primary"><GraduationCap size={18} /> OperAI Academy</p><h2 className="mt-2 text-xl font-semibold">Biblioteca de videoaulas</h2><p className="mt-1 text-sm text-muted-foreground">Salve como rascunho, confira a prévia e publique quando estiver pronta.</p></div>
      <Button disabled={status !== 'ready' || busy} onClick={() => setEditing('new')}><Plus size={16} /> Nova aula</Button>
    </div>
    {status === 'loading' ? <p role="status">Carregando biblioteca…</p> : status === 'error' ? <div role="alert" className="space-y-2"><p>Não foi possível carregar a biblioteca.</p><Button onClick={() => void reload()}>Tentar novamente</Button></div> : !lessons.length ? <div className="rounded-xl border border-dashed border-border p-8 text-center"><h3 className="font-semibold">Sua biblioteca está vazia</h3><p className="text-sm text-muted-foreground">Use “Nova aula” para enviar o primeiro vídeo.</p></div> : <>
      <p className="text-sm text-muted-foreground">{lessons.length} aula(s) · {lessons.filter(l => l.published).length} publicada(s). Para reorganizar, edite a ordem da aula: números menores aparecem primeiro.</p>
      <ol className="space-y-2">{lessons.map(l => <li key={l.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4"><span className="rounded-lg bg-muted px-3 py-2 text-sm tabular-nums" title="Ordem no curso">{l.position}</span>
        <div className="min-w-0 flex-1"><p className="text-xs font-medium text-muted-foreground">{l.published ? 'Publicada' : 'Rascunho'} · {lessonDuration(l.duration_seconds)}</p><h3 className="break-words font-semibold">{l.title}</h3></div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={() => setEditing(l)}>Prévia e edição</Button><Button size="sm" variant={l.published ? 'secondary' : 'default'} disabled={busy} onClick={() => void toggle(l)}>{l.published ? 'Retirar do ar' : 'Publicar'}</Button></div>
      </li>)}</ol></>}
  </section>;
}
