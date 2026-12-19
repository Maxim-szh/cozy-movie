'use client';

import { Companion } from '@/components/characters/companion';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PosterImage } from '@/components/ui/poster-image';
import type { Movie, MovieRating, Member } from '@/types/domain';

interface Props {
  movie: Movie;
  me: Member;
  partner?: Member;
  ratings: MovieRating[];
  onClose: () => void;
  onChanged: () => Promise<void>;
  /** Lets the parent page react to a status flip — e.g. jump the active
   * tab to "watched" so the card the user just marked doesn't seem to
   * vanish into thin air. */
  onStatusChange?: (status: Movie['status']) => void;
}

export function MovieDetailModal({ movie, me, partner, ratings, onClose, onChanged, onStatusChange }: Props) {
  const sheet=useRef<HTMLDivElement>(null);
  const [minutes,setMinutes]=useState(String(movie.minutes??''));
  const [genres,setGenres]=useState(movie.genres??'');
  const [together,setTogether]=useState(movie.together!==0);
  const [saved,setSaved]=useState(false);
  useLayoutEffect(()=>{
    const box=sheet.current;
    const source=document.querySelector('[data-film="'+CSS.escape(movie.id)+'"] img');
    if(!box||!source||!box.animate||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from=source.getBoundingClientRect(),to=box.getBoundingClientRect();
    const x=from.left+from.width/2-to.left-to.width/2;
    const y=from.top+from.height/2-to.top-to.height/2;
    box.animate([{transform:'translate('+x+'px,'+y+'px) scale('+Math.max(.15,from.width/to.width)+')',opacity:.45},
      {transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'});
  },[movie.id]);
  const swipe = useRef<{x: number; y: number} | null>(null);
  const myRating = ratings.find((r) => r.member_id === me.id);
  const partnerRating = partner ? ratings.find((r) => r.member_id === partner.id) : undefined;

  const [rating, setRating] = useState(myRating?.rating ?? 0);
  const [note, setNote] = useState(myRating?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(path: string, method: 'PATCH' | 'POST', body: object) {
    setError(null);
    setSaving(true);
    try {
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error('save_failed');
      await onChanged();
      return true;
    } catch {
      setError('Не удалось сохранить изменение. Проверьте связь и попробуйте ещё раз.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function markWatched() {
    if (await save(`/api/movies/${movie.id}`, 'PATCH', { status: 'watched',together,minutes:minutes?Number(minutes):null,genres })) {
      onStatusChange?.('watched');
    }
  }

  async function saveRating() {
    if (rating < 1) return;
    await save('/api/ratings', 'POST', { movieId: movie.id, memberId: me.id, rating, note: note.trim() || null });
  }

  async function archive() {
    if (await save(`/api/movies/${movie.id}`, 'PATCH', { status: 'archived' })) {
      onStatusChange?.('archived');
      onClose();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-cocoa/40 md:items-center" onClick={onClose}>
      <div
        ref={sheet}
        onTouchStart={event => {
          const point = event.touches[0];
          swipe.current = event.touches.length === 1 && point && event.currentTarget.scrollTop <= 0
            && !(event.target as Element).closest('button,input,textarea,select,a')
            ? { x: point.clientX, y: point.clientY } : null;
        }}
        onTouchMove={event => {
          if (event.currentTarget.scrollTop > 0 || event.touches.length !== 1) swipe.current = null;
        }}
        onTouchCancel={() => { swipe.current = null; }}
        onTouchEnd={event => {
          const start = swipe.current;
          const end = event.changedTouches[0];
          swipe.current = null;
          if (!start || !end || event.currentTarget.scrollTop > 0) return;
          const dy = end.clientY - start.y;
          if (dy > 78 && dy > Math.abs(end.clientX - start.x) * 1.6) onClose();
        }}
        className="relative isolate max-h-[85vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-xl2 bg-cream p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-sticker supports-[height:100dvh]:max-h-[85dvh] md:rounded-xl2"
        onClick={(e) => e.stopPropagation()}
      >
        {movie.poster_url && <div aria-hidden className="poster-wash"><PosterImage posterUrl={movie.poster_url} title="" eager className="h-full w-full"/></div>}
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-cocoa/25 md:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="min-w-0 break-words font-display text-xl font-bold text-cocoa">{movie.title}</h2>
          <button onClick={onClose} aria-label="Закрыть" className="ml-3 shrink-0 text-2xl text-cocoa-light">
            ✕
          </button>
        </div>

        <div className="relative mx-auto mb-4 h-64 w-44 shrink-0 overflow-hidden rounded-xl2 bg-blush/40 shadow-sticker">
          <PosterImage posterUrl={movie.poster_url} title={movie.title} className="h-full w-full" />
        </div>

        <div className="mb-4 space-y-3">
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={together} onChange={e=>{setTogether(e.target.checked);setSaved(false);}}/>Смотрели вместе</label>
          <details onChange={()=>setSaved(false)}>
            <summary className="cursor-pointer text-sm font-bold">{minutes?minutes+' мин':'Длительность'} · {genres||'Жанры'} ✎</summary>
            <label className="mt-2 block text-sm">Минуты<input type="number" min="1" max="1440" value={minutes} onChange={e=>setMinutes(e.target.value)} className="ml-2 w-24 rounded-xl bg-warm-white p-2 text-base"/></label>
            <label className="text-sm">Жанры через запятую<input maxLength={300} value={genres} onChange={e=>setGenres(e.target.value)} className="mt-1 w-full rounded-xl bg-warm-white p-2 text-base"/></label>
          </details>
          {(saved||minutes!==String(movie.minutes??'')||genres!==(movie.genres??'')||together!==(movie.together!==0))&&
            <Button disabled={saving||saved} onClick={async()=>setSaved(await save('/api/movies/'+movie.id,'PATCH',{minutes:minutes?Number(minutes):null,genres,together}))}>{saved?'Сохранено':'Сохранить данные'}</Button>}
        </div>
        {movie.status !== 'watched' && (
          <Button className="mb-4 w-full" onClick={markWatched} disabled={saving}>
            ❤️ Посмотрели
          </Button>
        )}

        {movie.status === 'watched' && (
          <div className="mb-4 flex flex-col gap-4">
            <div className="flex items-center gap-2"><Companion avatarKey={me.avatar_key} score={rating}/><b>{together?'Смотрели вдвоём':'Просмотрено'}</b>{partner&&<Companion avatarKey={partner.avatar_key} score={partnerRating?.rating}/>}</div>

            <div className="rounded-xl2 border border-blush bg-warm-white/60 p-3">
              <p className="mb-2 text-sm font-semibold text-cocoa-light">Твоя оценка (1–10)</p>
              <RatingGrid value={rating} onChange={setRating} />
            </div>

            <div className="rounded-xl2 border border-blush bg-warm-white/60 p-3">
              <p className="mb-1 text-sm font-semibold text-cocoa-light">Оценка {partner?.name ?? 'партнёра'}</p>
              {partnerRating ? (
                <p className="font-display text-2xl font-bold text-accent">{partnerRating.rating}/10</p>
              ) : (
                <p className="text-sm text-cocoa-light">Ещё не оценил(а) 🙈</p>
              )}
            </div>

            <textarea
              placeholder="Написать маленькую заметку..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="rounded-xl2 border border-blush bg-warm-white px-4 py-3 text-sm"
              rows={3}
            />
            <Button onClick={saveRating} disabled={saving || rating < 1}>
              {myRating ? 'Обновить оценку' : 'Сохранить оценку'}
            </Button>
          </div>
        )}

        {error && <p role="alert" className="sticky bottom-0 mb-3 rounded-lg bg-cream p-2 text-sm font-semibold text-accent">{error}</p>}
        <button onClick={archive} className="text-sm font-semibold text-cocoa-light underline" disabled={saving}>
          Убрать из списка
        </button>
      </div>
    </div>
  );
}

/** A 1-10 grid instead of 10 cramped stars — reads clearly at any width,
 * mobile or desktop, and makes the currently picked number unambiguous. */
function RatingGrid({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={cn(
            'flex aspect-square items-center justify-center rounded-lg text-sm font-bold transition-all',
            n === value
              ? 'bg-sunset-gradient text-warm-white shadow-glow scale-105'
              : n <= value
                ? 'bg-gold/40 text-cocoa'
                : 'bg-blush/50 text-cocoa-light hover:bg-blush'
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
