import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AcademyPlayer } from '@/components/roleta/AcademyPlayer';
import { checkMedia, media, uploadMedia, type Lesson } from '@/lib/academy';
import { supabase } from '@/integrations/supabase/client';

function useLocalUrl(file: File | null) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const value = URL.createObjectURL(file);
    setUrl(value); return () => URL.revokeObjectURL(value);
  }, [file]);
  return url;
}
export function AcademyLessonForm({ lesson, nextOrder, onSaved, onClose }: { lesson?: Lesson; nextOrder: number; onSaved: (lesson: Lesson) => void; onClose: () => void }) {
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [summary, setSummary] = useState(lesson?.summary ?? '');
  const [explanation, setExplanation] = useState(lesson?.explanation ?? '');
  const [order, setOrder] = useState(String(lesson?.position ?? nextOrder));
  const [video, setVideo] = useState<File | null>(null), [cover, setCover] = useState<File | null>(null);
  const [duration, setDuration] = useState(lesson?.duration_seconds ?? 0);
  const [feedback, setFeedback] = useState(''), [step, setStep] = useState(''), [pct, setPct] = useState(0);
  const [existingCover, setExistingCover] = useState('');
  const active = useRef<AbortController | null>(null);
  const localVideo = useLocalUrl(video), localCover = useLocalUrl(cover);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    let live = true;
    if (lesson?.cover_path) void media.createSignedUrl(lesson.cover_path, 3600).then(({data}) => { if (live && data) setExistingCover(data.signedUrl); });
    return () => { live = false; };
  }, [lesson?.cover_path]);
  function pick(file: File | undefined, kind: 'video' | 'cover') {
    setFeedback('');
    try { if (file) checkMedia(file, kind); }
    catch (e) { setFeedback((e as Error).message); file = undefined; }
    if (kind === 'video') { setVideo(file ?? null); setDuration(file ? 0 : lesson?.duration_seconds ?? 0); }
    else setCover(file ?? null);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (active.current) return;
    if (!title.trim() || (!video && !lesson)) { setFeedback('Informe o título e escolha um vídeo válido.'); return; }
    const controller = new AbortController(); active.current = controller;
    const uploaded: string[] = []; let writing = false;
    try {
      setFeedback(''); let videoPath = lesson?.video_path, coverPath = lesson?.cover_path ?? null;
      if (video) { setStep('Enviando vídeo'); setPct(0); videoPath = await uploadMedia(video, 'video', setPct, controller.signal); uploaded.push(videoPath); }
      if (cover) { setStep('Enviando capa'); setPct(0); coverPath = await uploadMedia(cover, 'cover', setPct, controller.signal); uploaded.push(coverPath); }
      if (controller.signal.aborted || !videoPath) throw new Error('Envio interrompido.');
      setStep('Salvando aula'); writing = true;
      const values = { title: title.trim(), summary: summary.trim(), explanation: explanation.trim(), position: Number(order), duration_seconds: duration, video_path: videoPath, cover_path: coverPath };
      const table = supabase.from('academy_lessons');
      const query = lesson ? table.update(values).eq('id', lesson.id) : table.insert({...values, published: false});
      const { data, error } = await query.select().single();
      if (error || !data) throw new Error('Não foi possível confirmar o salvamento. Confira a lista antes de tentar novamente.');
      if (!controller.signal.aborted) onSaved(data);
    } catch (err) {
      if (!writing && uploaded.length) await media.remove(uploaded);
      if (!controller.signal.aborted) setFeedback(err instanceof Error ? err.message : 'Não foi possível salvar a aula.');
    } finally { active.current = null; if (!controller.signal.aborted) setStep(''); }
  }
  return <form onSubmit={save} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
    <h2 className="text-xl font-semibold">{lesson ? 'Editar aula' : 'Nova aula'}</h2>
    <p className="text-sm text-muted-foreground">{lesson?.published ? 'Esta aula está publicada. As alterações salvas ficarão visíveis para os alunos.' : 'O rascunho só fica visível para os alunos depois de publicado.'}</p>
    <fieldset disabled={!!step} className="grid gap-4 sm:grid-cols-[1fr_9rem]">
      <label className="space-y-1 text-sm">Título<Input maxLength={160} required value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label className="space-y-1 text-sm">Ordem no curso<Input type="number" required min={1} max={2147483647} value={order} onChange={e => setOrder(e.target.value)} /></label>
      <label className="space-y-1 text-sm sm:col-span-2">Resumo<Textarea value={summary} onChange={e => setSummary(e.target.value)} placeholder="O que o aluno vai aprender?" /></label>
      <label className="space-y-1 text-sm sm:col-span-2">Explicação<Textarea rows={5} value={explanation} onChange={e => setExplanation(e.target.value)} placeholder="Descreva o passo a passo da aula." /></label>
      <label className="space-y-1 text-sm sm:col-span-2">{lesson ? 'Substituir vídeo' : 'Arquivo de vídeo'} · MP4 ou WebM, até 50 MB<Input type="file" required={!lesson} accept="video/mp4,video/webm" onChange={e => pick(e.target.files?.[0], 'video')} /></label>
      {localVideo ? <video key={localVideo} aria-label="Prévia do arquivo" controls playsInline preload="metadata" className="aspect-video max-h-72 w-full rounded-lg bg-black sm:col-span-2" src={localVideo} onLoadedMetadata={e => { const n = e.currentTarget.duration; setDuration(Number.isFinite(n) ? Math.round(n) : 0); }} onError={() => setFeedback('Este navegador não conseguiu reproduzir o arquivo. Prefira um MP4 com vídeo H.264.')} /> : lesson && <div className="max-w-lg sm:col-span-2"><AcademyPlayer path={lesson.video_path} title={lesson.title} /></div>}
      <label className="space-y-1 text-sm sm:col-span-2">Capa opcional · JPG, PNG ou WebP, até 5 MB<Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pick(e.target.files?.[0], 'cover')} /></label>
      {(localCover || existingCover) && <img alt="Prévia da capa" className="h-20 rounded-lg object-cover" src={localCover || existingCover} />}
    </fieldset>
    {step && <div role="status" className="space-y-1 text-sm"><p>{step}{step !== 'Salvando aula' && ` · ${pct}%`}</p>{step !== 'Salvando aula' && <progress value={pct} max={100} className="h-2 w-full accent-primary" />}</div>}
    {feedback && <p role="alert" className="text-sm text-destructive">{feedback}</p>}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!!step}>{lesson ? 'Salvar alterações' : 'Salvar rascunho'}</Button><Button type="button" variant="outline" disabled={!!step} onClick={onClose}>Cancelar</Button></div>
  </form>;
}
