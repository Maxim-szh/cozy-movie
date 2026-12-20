'use client';

import { PosterImage } from '@/components/ui/poster-image';
import { Button } from '@/components/ui/button';
import { CelebrationBurst } from './celebration-burst';
import type { Movie, Member } from '@/types/domain';

interface Props {
  movie: Movie;
  addedByMember?: Member;
  onWatchNow: () => void;
  onSkip: () => void;
  onRemove: () => void;
  busy?: boolean;
  error?: string | null;
}

export function ResultScreen({ movie, addedByMember, onWatchNow, onSkip, onRemove, busy, error }: Props) {
  return (
    <section className="film-result">
      <CelebrationBurst />
      <p className="result-label">✦ Кино на вечер ✦</p>
      <div className="result-art">
        <PosterImage eager posterUrl={movie.poster_url} title={movie.title} className="h-full w-full" />
      </div>

      <div className="result-info">
        <h2 className="font-display font-bold" title={movie.title}>{movie.title}</h2>
        <p className="text-cocoa-light">
          {movie.release_year ?? '—'} {movie.kp_rating ? `· ⭐ ${movie.kp_rating}` : ''}
        </p>
        {addedByMember && <p className="truncate text-sm text-cocoa-light">Выбор · {addedByMember.name}</p>}
      </div>

      <div className="result-actions">
        {error && <p role="alert" className="text-sm font-semibold text-accent">{error}</p>}
        <Button size="lg" onClick={onWatchNow} disabled={busy} className="w-full">
          ❤️ Смотрим!
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSkip} disabled={busy} className="flex-1">
            Не сегодня
          </Button>
          <Button variant="ghost" onClick={onRemove} disabled={busy} className="flex-1">
            Убрать
          </Button>
        </div>
      </div>
    </section>
  );
}
