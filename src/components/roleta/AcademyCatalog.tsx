import { useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock3, Play } from 'lucide-react';
import { lessonDuration, type Lesson } from '@/lib/academy';
import { cn } from '@/lib/utils';

export const tracks = ['Primeiros passos', 'Estratégias e gerenciamento', 'Operação e acompanhamento'];
const sheets = ['/academy/primeiros-passos.jpg', '/academy/estrategias.jpg', '/academy/operacao.jpg'];
export const numberLabel = (n: number) => String(n).padStart(2, '0');

export function catalogItem(lesson: Lesson, index: number) {
  // Numbered lesson titles retain their subject artwork even when reordered.
  const prefix = /^aula\s+(\d+)\s*[-—–:.]\s*/i.exec(lesson.title);
  const subject = Number(prefix?.[1]) || index + 1;
  const title = lesson.title.slice(prefix?.[0].length ?? 0).trim() || lesson.title;
  const track = index < 4 ? 0 : index < 8 ? 1 : 2;
  return { lesson, index, title, track, subject };
}
export type CatalogItem = ReturnType<typeof catalogItem>;

function Cover({ item, url }: { item: CatalogItem; url?: string }) {
  const [failed, setFailed] = useState('');
  if (url && failed !== url) {
    return <img alt="" src={url} onError={() => setFailed(url)} className="absolute inset-0 h-full w-full object-cover" />;
  }
  // Crop individual scenes from the two 2x2 sheets and the final vertical pair.
  const slot = Math.min(item.subject, 10) - 1;
  const sheet = Math.floor(slot / 4);
  const width = sheet === 2 ? 1024 : 768;
  const x = sheet === 2 ? 0 : (slot % 2) * width;
  const y = (sheet === 2 ? slot % 2 : Math.floor((slot % 4) / 2)) * 512;
  return <svg aria-hidden="true" className="absolute inset-0 h-full w-full overflow-hidden" viewBox={`${x + 24} ${y + 24} ${width - 48} 464`} preserveAspectRatio="xMidYMid slice">
    <image href={sheets[sheet]} width={sheet === 2 ? 1024 : 1536} height="1024" />
  </svg>;
}

type CatalogProps = {
  covers: Record<string, string>;
  onPlay: (item: CatalogItem) => void;
};

export function AcademyFeature({ item, covers, action, onPlay }: CatalogProps & { item: CatalogItem; action: string }) {
  const { index, title, lesson } = item;
  return <article className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#071326] text-white shadow-xl shadow-black/10">
    <div className="absolute inset-x-0 top-0 -z-20 aspect-video sm:inset-y-0 sm:left-auto sm:aspect-auto sm:w-[62%]">
      <Cover item={item} url={covers[lesson.cover_path ?? '']} />
    </div>
    <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#071326] from-50% via-[#071326]/80 via-65% to-transparent sm:bg-gradient-to-r sm:from-40% sm:via-[#071326]/65 sm:via-55% sm:to-80%" />
    <div className="relative flex min-h-[320px] flex-col items-start justify-center p-5 pt-[40%] sm:w-[61%] sm:p-8 xl:p-12">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs font-medium">
        <span className="rounded-md bg-blue-500/20 px-2.5 py-1 uppercase tracking-widest text-blue-200">Aula {numberLabel(index + 1)}</span>
        <span className="flex items-center gap-1.5 text-slate-200"><Clock3 size={14} /> {lessonDuration(lesson.duration_seconds)}</span>
      </div>
      <h2 className="w-full break-words font-display text-3xl font-semibold leading-tight tracking-tight md:text-4xl xl:text-5xl">{title}</h2>
      {lesson.summary && <p className="mt-3 line-clamp-3 w-full max-w-lg break-words text-sm leading-relaxed text-slate-300 md:text-base">{lesson.summary}</p>}
      <button type="button" onClick={() => onPlay(item)} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-blue-100 focus-visible:outline-offset-4">
        <Play size={17} fill="currentColor" /> {action}
      </button>
    </div>
  </article>;
}

export function AcademyTrack({ items, covers, completed, onPlay }: CatalogProps & { items: CatalogItem[]; completed: string[] }) {
  const strip = useRef<HTMLOListElement>(null);
  if (!items.length) return null;
  const track = items[0].track;
  const name = tracks[track];
  const done = items.filter(item => completed.includes(item.lesson.id)).length;
  function slide(direction: number) {
    const row = strip.current;
    if (!row) return;
    const step = (row.firstElementChild?.clientWidth ?? row.clientWidth) + 16;
    row.scrollBy({ left: direction * step, behavior: 'smooth' });
  }
  return <section aria-label={name}>
    <div className="mb-3 flex items-end justify-between gap-2">
      <div>
        <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-blue-300">
          Trilha {numberLabel(track + 1)} <span className="h-1 w-1 rounded-full bg-slate-500" />
          <span className="font-medium normal-case tracking-normal text-muted-foreground">{done} de {items.length} concluídas</span>
        </p>
        <h2 className="font-display text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{name}</h2>
      </div>
      {items.length > 1 && <div className={cn('flex shrink-0 gap-1', items.length <= 2 && 'sm:hidden', items.length === 3 && 'md:hidden', items.length === 4 && 'xl:hidden')}>
        {[-1, 1].map(dir => <button key={dir} type="button" aria-label={`${dir < 0 ? 'Voltar' : 'Avançar'} em ${name}`} onClick={() => slide(dir)} className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-surface text-slate-300 transition hover:border-blue-400 hover:text-white">
          {dir < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>)}
      </div>}
    </div>
    <ol ref={strip} className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(item => {
        const { index, lesson, title } = item;
        const finished = completed.includes(lesson.id);
        return <li key={lesson.id} className="w-[79%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] md:w-[calc((100%-2rem)/3)] xl:w-[calc((100%-3rem)/4)]">
          <button type="button" onClick={() => onPlay(item)} className="group block w-full rounded-xl text-left focus-visible:outline-offset-[-2px] focus-visible:outline-blue-400">
            <span className="relative block aspect-video overflow-hidden rounded-xl bg-surface ring-1 ring-inset ring-white/10">
              <span className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105">
                <Cover item={item} url={covers[lesson.cover_path ?? '']} />
              </span>
              <span className="absolute inset-0 rounded-xl bg-gradient-to-t from-black/50 via-transparent to-transparent ring-1 ring-inset ring-white/10 group-hover:ring-blue-400" />
              {finished && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-md bg-emerald-950/90 px-2 py-1 text-[11px] font-semibold text-emerald-200"><Check size={13} /> Concluída</span>}
              <span className="absolute bottom-2 left-2 grid h-8 w-8 place-items-center rounded-full border border-white/40 bg-black/40 text-white backdrop-blur-sm transition group-hover:bg-white group-hover:text-slate-950"><Play fill="currentColor" size={13} /></span>
              <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-1 text-xs font-medium tabular-nums text-white">{lessonDuration(lesson.duration_seconds)}</span>
            </span>
            <span className="mt-3 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Aula {numberLabel(index + 1)}</span>
            <span className="mt-0.5 block break-words font-display text-base font-semibold leading-snug transition-colors group-hover:text-blue-300">{title}</span>
          </button>
        </li>;
      })}
    </ol>
  </section>;
}
