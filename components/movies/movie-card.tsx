'use client';

import { cn } from '@/lib/utils';
import { PosterImage } from '@/components/ui/poster-image';
import type { Movie } from '@/types/domain';

interface Props {
  movie: Movie;
  together?: boolean;
  onClick?: () => void;
  /** True when the partner has this same title in their own collection too —
   * shown as a small "общий" badge instead of two disconnected cards. */
  shared?: boolean;
  /** Average rating (1-10) across everyone who rated it, if any. */
  avgRating?: number | null;
}

const STATUS_STYLE: Record<Movie['status'], { label: string; className: string }> = {
  active: { label: 'Хочу посмотреть', className: 'bg-sky/80 text-cocoa' },
  watching: { label: 'Смотрим сейчас', className: 'bg-gold-gradient text-cocoa' },
  watched: { label: 'Посмотрели', className: 'bg-mint/80 text-cocoa' },
  rejected: { label: 'Не хотим', className: 'bg-cocoa-light/30 text-cocoa' },
  archived: { label: 'В архиве', className: 'bg-cocoa-light/20 text-cocoa-light' },
};

export function MovieCard({ movie, onClick, shared, avgRating, together }: Props) {
  const status = STATUS_STYLE[movie.status];
  return (
    <button
      type="button"
      data-film={movie.id}
      onClick={onClick}
      className="group flex w-full min-w-0 flex-col gap-1.5 text-left"
    >
      <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-2xl bg-blush/40 shadow-soft transition-transform duration-200 group-hover:-translate-y-1">
        <PosterImage posterUrl={movie.poster_url} title={movie.title} className="absolute inset-0" />
        <span className={cn('absolute left-1.5 top-1.5 max-w-[calc(100%-12px)] rounded-full px-2 py-1 text-center text-[10px] font-bold leading-tight', movie.status === 'active' ? 'bg-[#fff4e0]/95 text-[#502f40]' : status.className)}>
          {together && movie.status === 'active' ? 'Хотим посмотреть' : status.label}
        </span>
        {shared && (
          <span aria-label="У обоих" className="absolute bottom-1.5 left-1.5 rounded-full bg-[#502f40]/85 px-1.5 py-1 text-xs">
            💞
          </span>
        )}
        {movie.status === 'watched' && avgRating != null && (
          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-cocoa/75 px-2 py-0.5 text-[10px] font-bold text-warm-white">
            ⭐ {avgRating.toFixed(1)}
          </span>
        )}
      </div>
      <p className="line-clamp-2 min-h-[2.1em] text-sm font-semibold leading-tight text-cocoa">{movie.title}</p>
      <p className="text-xs text-cocoa-light">{movie.release_year ?? '—'}</p>
    </button>
  );
}
