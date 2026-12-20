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
  const metadata = [movie.minutes ? movie.minutes + ' мин' : '', movie.genres].filter(Boolean).join(' · ');
  const [together,setTogether]=useState(movie.together!==0);
  const [saved,setSaved]=useState(false);
  const [confirmArchive,setConfirmArchive]=useState(false);
  const watched = movie.status === 'watched';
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
    if (await save(`/api/movies/${movie.id}`, 'PATCH', { status: 'watched',together })) {
      onStatusChange?.('watched');
    }
  }

  async function saveRating() {
    if (rating < 1) return;
    const ok = await save('/api/ratings', 'POST', { movieId: movie.id, memberId: me.id, rating, note: note.trim() || null });
    if (ok) setSaved(true);
  }

  async function changeTogether(next: boolean) {
    if (next === together || saving) return;
    if (!watched || await save('/api/movies/'+movie.id,'PATCH',{together:next})) setTogether(next);
  }

  async function archive() {
    if (await save(`/api/movies/${movie.id}`, 'PATCH', { status: 'archived' })) {
      onStatusChange?.('archived');
      onClose();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center" onClick={onClose}
      onKeyDown={e=>{if(e.key==='Escape') onClose();}}>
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
        role="dialog" aria-modal="true" aria-labelledby="film-title"
        className="movie-sheet relative isolate w-full max-w-lg overflow-y-auto overscroll-contain bg-cream text-cocoa shadow-sticker"
        onClick={e=>e.stopPropagation()}
      >
        {movie.poster_url && <div aria-hidden className="poster-wash"><PosterImage posterUrl={movie.poster_url} title="" eager className="h-full w-full"/></div>}
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-cocoa/25 md:hidden"/>
        <header className="flex items-start gap-3">
          <PosterImage posterUrl={movie.poster_url} title={movie.title} eager className="aspect-[2/3] w-[25%] max-w-28 shrink-0 rounded-2xl shadow-sticker"/>
          <div className="min-w-0 flex-1 self-center">
            <p className="mb-1 text-xs font-bold text-accent">{watched?'Просмотрено':movie.status==='watching'?'Смотрим':'В очереди'}</p>
            <h2 id="film-title" className="break-words font-display text-xl font-bold leading-tight">{movie.title}</h2>
            <p className="mt-1 text-sm font-semibold">{[movie.release_year, movie.kp_rating ? '★ '+movie.kp_rating : null].filter(Boolean).join(' · ')}</p>
            {metadata && <p className="mt-1 text-xs text-cocoa-light">{metadata}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-warm-white text-lg shadow-sm">✕</button>
        </header>

        <div role="group" aria-label="Как смотрели" className="cozy-options my-4 grid grid-cols-2">
          <button disabled={saving} aria-pressed={together} onClick={()=>changeTogether(true)}>Вместе</button>
          <button disabled={saving} aria-pressed={!together} onClick={()=>changeTogether(false)}>Отдельно</button>
        </div>
        {watched ? <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div className="review-person">
              <Companion avatarKey={me.avatar_key} score={rating}/>
              <div className="min-w-0"><p className="truncate">Моя оценка</p><b>{rating ? rating+'/10' : '—'}</b></div>
            </div>
            {partner && <div className="review-person">
              <Companion avatarKey={partner.avatar_key} score={partnerRating?.rating}/>
              <div className="min-w-0"><p className="truncate">{partner.name}</p><b>{partnerRating ? partnerRating.rating+'/10' : '—'}</b></div>
            </div>}
          </div>
          <RatingGrid value={rating} onChange={n=>{setRating(n);setSaved(false);}} disabled={saving}/>
          <details className="my-3 rounded-2xl bg-warm-white/80 px-3">
            <summary className="cursor-pointer py-3 text-sm font-semibold">{note.trim()?'Моя заметка':'Добавить заметку'}</summary>
            <textarea aria-label="Моя заметка" value={note} maxLength={500} disabled={saving}
              onChange={e=>{setNote(e.target.value);setSaved(false);}}
              className="mb-3 w-full resize-none rounded-xl bg-cream p-3 text-base" rows={3}/>
          </details>
          <Button className="w-full" disabled={saving || !rating || saved} onClick={saveRating}>
            {saved?'✓ Оценка сохранена':rating?'Сохранить · '+rating+'/10':'Выберите оценку'}
          </Button>
        </> : <Button className="w-full" onClick={markWatched} disabled={saving}>Отметить просмотренным</Button>}
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-accent">{error}</p>}
        <div className="mt-3 text-center">
          {confirmArchive ? <div className="flex justify-center gap-2">
            <Button variant="ghost" disabled={saving} onClick={()=>setConfirmArchive(false)}>Отмена</Button>
            <Button variant="danger" disabled={saving} onClick={archive}>Убрать фильм</Button>
          </div> : <button disabled={saving} onClick={()=>setConfirmArchive(true)} className="min-h-[44px] text-sm text-cocoa-light">Убрать из списка</button>}
        </div>
      </div>
    </div>
  );
}

/** A 1-10 grid instead of 10 cramped stars — reads clearly at any width,
 * mobile or desktop, and makes the currently picked number unambiguous. */
export function RatingGrid({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="score-grid grid grid-cols-5 gap-1.5">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={n + ' из 10'}
          aria-pressed={n === value}
          onClick={() => onChange(n)}
          className={cn(
            'flex min-h-[44px] items-center justify-center rounded-xl text-base font-bold',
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
