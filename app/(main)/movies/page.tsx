'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { MovieCard } from '@/components/movies/movie-card';
import { AddMovieModal } from '@/components/movies/add-movie-modal';
import { MovieDetailModal } from '@/components/movies/movie-detail-modal';
import { Button } from '@/components/ui/button';
import { AmbientDecor } from '@/components/decor/ambient-decor';
import { cn } from '@/lib/utils';
import type { Movie } from '@/types/domain';

type Tab = 'all' | 'active' | 'watched';
type Collection = 'mine' | 'partner' | 'everyone';

const COLLECTIONS: { key: Collection; label: string }[] = [
  { key: 'mine', label: 'Мои' },
  { key: 'partner', label: 'Партнёра' },
  { key: 'everyone', label: 'Наши фильмы' },
];

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'Все' },
  { key: 'active', label: 'Хочу посмотреть' },
  { key: 'watched', label: 'Посмотренные' },
];

/** Normalizes a title for "is this the same movie" comparisons — case and
 * surrounding whitespace shouldn't make two entries count as different. */
function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function MyMoviesPage() {
  const { memberId } = useActiveProfile();
  const { members, movies, ratings, refresh } = useAppData();

  const [tab, setTab] = useState<Tab>('all');
  const [collection, setCollection] = useState<Collection>('mine');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const me = members.find((m) => m.id === memberId);
  const partner = members.find((m) => m.id !== memberId);
  const selectedMovie = movies.find((m) => m.id === selectedId) ?? null;

  // A movie counts as "shared" when both members have it (by normalized
  // title) in their own collections — purely a display concept, no schema
  // change needed, so it stays safe to test without worrying about migrations.
  const sharedTitles = useMemo(() => {
    const byTitle = new Map<string, Set<string>>();
    for (const m of movies) {
      if (m.status === 'archived') continue;
      const key = normalizeTitle(m.title);
      if (!byTitle.has(key)) byTitle.set(key, new Set());
      byTitle.get(key)!.add(m.added_by);
    }
    const shared = new Set<string>();
    for (const [key, owners] of byTitle) if (owners.size > 1) shared.add(key);
    return shared;
  }, [movies]);

  const avgRatingByMovie = useMemo(() => {
    const byTitle = new Map<string, number[]>();
    for (const m of movies) {
      const key = normalizeTitle(m.title);
      const rs = ratings.filter((r) => r.movie_id === m.id).map((r) => r.rating);
      if (!byTitle.has(key)) byTitle.set(key, []);
      byTitle.get(key)!.push(...rs);
    }
    const avg = new Map<string, number>();
    for (const [key, vals] of byTitle) if (vals.length) avg.set(key, vals.reduce((a, b) => a + b, 0) / vals.length);
    return avg;
  }, [movies, ratings]);

  const filtered = useMemo(() => {
    const ownerId = collection === 'mine' ? me?.id : partner?.id;
    return movies.filter((movie) => {
      if (movie.status === 'archived') return false;
      if (collection !== 'everyone' && movie.added_by !== ownerId) return false;
      if (tab === 'active') return movie.status === 'active' || movie.status === 'watching';
      return tab === 'all' || movie.status === tab;
    });
  }, [collection, me?.id, movies, partner?.id, tab]);

  function handleStatusChange(newStatus: Movie['status']) {
    // Jump the visible tab so the movie the user just acted on doesn't
    // seem to vanish — it moved to a different tab, not out of the list.
    if (newStatus === 'watched' && (tab === 'active')) setTab('watched');
    if (newStatus === 'archived') {
      // stays wherever it is; archived items are excluded everywhere, which
      // is the expected "removed" behaviour for that action specifically.
    }
  }

  if (!me) {
    return <p className="py-10 text-center text-cocoa-light">Загружаем...</p>;
  }

  return (
    // A plain flex column: normal-flow header (auto height) on top, and a
    // `flex-1` scrollable body below it. This is the one layout technique
    // that can't get the header/content overlap wrong on any browser —
    // there's no position math to get wrong, because the header was never
    // taken out of the document flow in the first place. `min-h-0` on the
    // scrollable body is required for a flex child to be allowed to
    // actually scroll instead of stretching to fit its content.
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-3 pt-3 sm:px-6 sm:pt-6 md:px-12 md:pt-10">
        <div className="flex flex-col gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl2 bg-sunset-gradient px-3 py-3 shadow-glow sm:px-6 sm:py-5">
            <h1 className="font-display text-lg font-extrabold text-white sm:text-2xl">🎞️ Фильмы</h1>
            <Button variant="gold" className="px-3 text-sm sm:px-5 sm:text-base" onClick={() => setShowAdd(true)}>
              + Добавить
            </Button>
          </div>

          <div role="group" aria-label="Чья коллекция" className="flex gap-1 rounded-full bg-blush/40 p-1 sm:w-fit">
            {COLLECTIONS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={collection === key}
                onClick={() => setCollection(key)}
                className={cn(
                  'min-h-10 grow whitespace-nowrap rounded-full px-1 text-xs font-semibold transition-colors min-[360px]:text-[13px] sm:px-4 sm:text-sm',
                  collection === key ? 'bg-warm-white text-cocoa shadow-sm' : 'text-cocoa-light hover:bg-blush/30'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Статус фильма" className="flex items-center justify-between gap-1 sm:justify-start sm:gap-4">
            {TABS.map((t) => (
              <button
                key={t.key}
                aria-pressed={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  'relative min-h-10 rounded-full px-1 text-[11px] font-semibold transition-colors min-[355px]:text-xs sm:px-3 sm:text-sm',
                  tab === t.key
                    ? 'text-cocoa after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:bg-accent'
                    : 'text-cocoa-light hover:text-cocoa'
                )}
              >
                {t.key === 'active' && collection === 'everyone' ? 'Хотим посмотреть' : t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="app-scroll relative min-h-0 flex-1 px-3 pb-28 pt-3 sm:px-6 sm:pt-5 md:px-12 md:pb-10">
        <AmbientDecor />

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <p className="animate-floaty text-6xl">🎞️</p>
            <p className="font-display text-lg font-semibold text-cocoa">Пока здесь пусто</p>
            <p className="text-sm text-cocoa-light">Но это ненадолго 🍿</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 xs:grid-cols-3 sm:grid-cols-4 md:gap-4 lg:grid-cols-5 xl:grid-cols-6">
            {/* `initial={false}` on AnimatePresence: cards only animate when
                actually removed (e.g. skipped/deleted), not when the page
                first renders — appearing one after another with a stagger
                delay is what made the whole page look like it was still
                loading piece by piece. */}
            <AnimatePresence initial={false}>
              {filtered.map((movie) => (
                <motion.div key={movie.id} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
                  <MovieCard
                    together={collection === 'everyone'}
                    movie={movie}
                    onClick={() => setSelectedId(movie.id)}
                    shared={sharedTitles.has(normalizeTitle(movie.title))}
                    avgRating={avgRatingByMovie.get(normalizeTitle(movie.title)) ?? null}
                  />
                  {collection === 'everyone' && (
                    <p className="mt-1 truncate px-1 text-xs text-cocoa-light">
                      {members.find((member) => member.id === movie.added_by)?.name}
                    </p>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showAdd && (
          <AddMovieModal
            together={collection === 'everyone'}
            memberId={me.id}
            onClose={() => setShowAdd(false)}
            onAdded={() => {
              setCollection((current) => current === 'partner' ? 'mine' : current);
              setTab((current) => current === 'watched' ? 'active' : current);
              return refresh();
            }}
          />
        )}
      </AnimatePresence>

      {selectedMovie && (
        <MovieDetailModal
          movie={selectedMovie}
          me={me}
          partner={partner}
          ratings={ratings.filter((r) => r.movie_id === selectedMovie.id)}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
}
