'use client';

import { MovieDetailModal, RatingGrid } from '@/components/movies/movie-detail-modal';
import { SectionHeader } from '@/components/layout/main-nav';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { Card } from '@/components/ui/card';
import { AmbientDecor } from '@/components/decor/ambient-decor';
import { cn } from '@/lib/utils';
import { PosterImage } from '@/components/ui/poster-image';
import { PageScroll } from '@/components/layout/page-scroll';



export default function HistoryPage() {
  const { memberId } = useActiveProfile();
  const { state, members, movies, ratings, refresh } = useAppData();
  const [open,setOpen]=useState('');
  const selected=movies.find(m=>m.id===open);


  const me = members.find((m) => m.id === memberId);
  const partner = members.find((m) => m.id !== memberId);

  const [scoring, setScoring] = useState('');
  const scorePanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scoring) scorePanel.current?.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [scoring]);
  const [scoreError, setScoreError] = useState(false);
  async function rate(movieId: string, rating: number) {
    if (!me || pending) return;
    const previous = ratings.find(r => r.movie_id === movieId && r.member_id === me.id);
    setPending(movieId);
    setScoreError(false);
    try {
      const response = await fetch('/api/ratings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ movieId, memberId: me.id, rating, note: previous?.note ?? null }),
      });
      if (!response.ok) throw Error();
      await refresh();
      setScoring('');
      navigator.vibrate?.(12);
    } catch { setScoreError(true); }
    finally { setPending(''); }
  }

  const [filter, setFilter] = useState('Все');
  const [pending, setPending] = useState('');
  const [error, setError] = useState(false);
  async function restore(id: string) {
    setPending(id);
    setError(false);
    try {
      const res = await fetch('/api/movies/' + id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'active' }),
      });
      if (!res.ok) throw new Error();
      await refresh();
    } catch { setError(true); }
    finally { setPending(''); }
  }

  const watched = useMemo(() => movies.filter((m) => m.status === 'watched'), [movies]);

  const rows = useMemo(() => {
    const threshold = state?.favorites_threshold ?? 8;
    const enriched = watched.map((movie) => {
      const movieRatings = ratings.filter((r) => r.movie_id === movie.id);
      const myR = movieRatings.find((r) => r.member_id === me?.id)?.rating ?? null;
      const partnerR = movieRatings.find((r) => r.member_id === partner?.id)?.rating ?? null;
      const avg = myR && partnerR ? (myR + partnerR) / 2 : myR ?? partnerR ?? null;
      const isFavorite = myR !== null && partnerR !== null && myR >= threshold && partnerR >= threshold;
      return { movie, myR, partnerR, avg, isFavorite };
    });

    const filtered = enriched.filter(row => filter === 'Все' || (filter === 'Любимые' ? row.isFavorite : filter === 'Оценка партнёра' ? row.partnerR !== null : row.myR === null));

    return filtered.sort((a,b) => (b.movie.watched_at ?? '').localeCompare(a.movie.watched_at ?? ''));
  }, [watched, ratings, me, partner, state, filter]);

  return (
    <PageScroll>
      <div className="relative flex flex-col gap-4">
        <AmbientDecor />

        <SectionHeader />

        {error && <p role="alert">Не удалось вернуть фильм в очередь</p>}
        <div className="cozy-options cozy-filter" role="group" aria-label="Фильтр истории">
          {['Все', 'Любимые', 'Без моей оценки', 'Оценка партнёра'].map(value => (
            <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>
          ))}
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">

            <p className="font-display text-lg font-semibold text-cocoa">{watched.length ? 'По этому фильтру фильмов нет' : 'Пока нет просмотренных фильмов'}</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map(({ movie, myR, partnerR, avg, isFavorite }) => (
              <div key={movie.id}>
                <Card className={cn('grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3', isFavorite && 'gradient-border')}>
                  <button data-film={movie.id} onClick={()=>setOpen(movie.id)} className="h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-blush/40 shadow-sticker">
                    <PosterImage posterUrl={movie.poster_url} title={movie.title} className="h-full w-full" />
                  </button>
                  <div className="flex min-w-0 flex-col justify-center break-words">
                    <p className="font-display font-semibold text-cocoa">
                      {movie.title} {isFavorite && '💕'}
                    </p>
                    <p className="text-xs text-cocoa-light">{movie.release_year ?? '—'}</p>
                    <button className="mt-2 min-h-[44px] rounded-xl bg-gold/40 px-2 text-sm font-bold"
                      disabled={!!pending} aria-expanded={scoring===movie.id}
                      onClick={()=>{setScoreError(false);setScoring(scoring===movie.id?'':movie.id);}}>
                      ★ {myR ? 'Моя оценка · '+myR+'/10' : 'Оценить фильм'}
                    </button>
                    <p className="mt-2 text-sm text-cocoa-light">{partner?.name ?? 'Партнёр'} · {partnerR ?? '—'}</p>
                    <button className="mt-2 self-start rounded-full bg-blush px-3 py-2 text-xs font-bold text-cocoa" disabled={!!pending} onClick={() => {setScoring('');void restore(movie.id);}}>
                      {pending === movie.id && scoring !== movie.id ? 'Возвращаем…' : 'Вернуть в очередь'}
                    </button>
                    {avg !== null && <p className="text-sm font-extrabold text-accent">⭐ Средняя: {avg.toFixed(1)}</p>}
                  </div>
                  {scoring===movie.id && <div ref={scorePanel} className="quick-score col-span-2 scroll-mb-4">
                    <p className="mb-2 text-sm">{pending ? 'Сохраняем…' : 'Нажмите на оценку, чтобы сохранить'}</p>
                    <RatingGrid value={myR??0} disabled={!!pending} onChange={n=>rate(movie.id,n)}/>
                    {scoreError && <p role="alert">Не удалось сохранить оценку. Попробуйте ещё раз.</p>}
                  </div>}
                </Card>
              </div>
            ))}
          </div>
        )}
      </div>
      {selected&&me&&<MovieDetailModal movie={selected} me={me} partner={partner} ratings={ratings.filter(r=>r.movie_id===open)} onClose={()=>setOpen('')} onChanged={refresh}/>}
    </PageScroll>
  );
}
