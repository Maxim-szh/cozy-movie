'use client';

import { useMemo, useState } from 'react';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { Card } from '@/components/ui/card';
import { AmbientDecor } from '@/components/decor/ambient-decor';
import { cn } from '@/lib/utils';
import { PosterImage } from '@/components/ui/poster-image';
import { PageScroll } from '@/components/layout/page-scroll';

type Sort = 'newest' | 'oldest' | 'rating';

export default function HistoryPage() {
  const { memberId } = useActiveProfile();
  const { state, members, movies, ratings, refresh } = useAppData();
  const [sort, setSort] = useState<Sort>('newest');

  const me = members.find((m) => m.id === memberId);
  const partner = members.find((m) => m.id !== memberId);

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

    const filtered = enriched.filter(row => filter === 'Все' || (filter === 'Любимые' ? row.isFavorite : row.myR === null));

    return [...filtered].sort((a, b) => {
      if (sort === 'newest') return (b.movie.watched_at ?? '').localeCompare(a.movie.watched_at ?? '');
      if (sort === 'oldest') return (a.movie.watched_at ?? '').localeCompare(b.movie.watched_at ?? '');
      return (b.avg ?? 0) - (a.avg ?? 0);
    });
  }, [watched, ratings, me, partner, sort, state, filter]);

  return (
    <PageScroll>
      <div className="relative flex flex-col gap-5">
        <AmbientDecor />

        <div className="rounded-xl2 bg-sunset-gradient px-6 py-5 shadow-glow">
          <h1 className="font-display text-2xl font-extrabold text-warm-white">🎬 Наша история</h1>
        </div>

        {error && <p role="alert">Не удалось вернуть фильм в очередь</p>}
        <div className="flex flex-wrap gap-2">
          {['Все', 'Любимые', 'Без моей оценки'].map(value => (
            <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}
              className="rounded-full bg-blush/30 px-3 py-2 text-sm font-bold text-cocoa aria-pressed:bg-accent aria-pressed:text-white">{value}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['newest', 'oldest', 'rating'] as Sort[]).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-semibold transition-all',
                sort === s ? 'bg-sunset-gradient text-warm-white shadow-glow' : 'bg-blush/60 text-cocoa-light hover:bg-blush'
              )}
            >
              {s === 'newest' ? 'Новые' : s === 'oldest' ? 'Старые' : 'По оценке'}
            </button>
          ))}
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <p className="animate-floaty text-6xl">🎬</p>
            <p className="font-display text-lg font-semibold text-cocoa">{watched.length ? 'По этому фильтру фильмов нет' : 'Пока нет просмотренных фильмов'}</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map(({ movie, myR, partnerR, avg, isFavorite }) => (
              <div key={movie.id}>
                <Card className={cn('flex gap-4', isFavorite && 'gradient-border')}>
                  <div className="h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-blush/40 shadow-sticker">
                    <PosterImage posterUrl={movie.poster_url} title={movie.title} className="h-full w-full" />
                  </div>
                  <div className="flex flex-1 flex-col justify-center">
                    <p className="font-display font-semibold text-cocoa">
                      {movie.title} {isFavorite && '💕'}
                    </p>
                    <p className="text-xs text-cocoa-light">{movie.release_year ?? '—'}</p>
                    <p className="mt-1 text-sm text-cocoa-light">
                      ❤️ Твоя оценка: {myR ?? '—'} · ❤️ {partner?.name ?? 'Партнёр'}: {partnerR ?? '—'}
                    </p>
                    <button className="self-start py-2 text-sm font-bold text-accent" disabled={!!pending} onClick={() => restore(movie.id)}>
                      {pending === movie.id ? 'Возвращаем…' : 'Вернуть в очередь'}
                    </button>
                    {avg !== null && <p className="text-sm font-extrabold text-accent">⭐ Средняя: {avg.toFixed(1)}</p>}
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageScroll>
  );
}
