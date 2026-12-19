'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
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
  const [showBurst] = useState(true);

  return (
    <div className="relative flex flex-col items-center gap-4 py-4 text-center">
      {showBurst && <CelebrationBurst />}

      <motion.p
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-display text-xl font-bold text-cocoa"
      >
        ✨ Тебе выпал...
      </motion.p>

      <motion.div
        initial={{ scale: 0.96 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 180, damping: 24 }}
        className="aspect-[7/10] w-56 max-w-full overflow-hidden rounded-xl2 border-4 border-warm-white shadow-sticker"
      >
        <PosterImage eager posterUrl={movie.poster_url} title={movie.title} className="h-full w-full" />
      </motion.div>

      <div className="w-full">
        <h2 className="break-words font-display text-2xl font-bold text-cocoa">{movie.title}</h2>
        <p className="text-cocoa-light">
          {movie.release_year ?? '—'} {movie.kp_rating ? `· ⭐ ${movie.kp_rating}` : ''}
        </p>
        {addedByMember && <p className="mt-1 text-sm text-cocoa-light">Добавил(а): ❤️ {addedByMember.name}</p>}
      </div>

      <div className="mt-2 flex w-full max-w-xs flex-col gap-3">
        {error && <p role="alert" className="text-sm font-semibold text-accent">{error}</p>}
        <Button size="lg" onClick={onWatchNow} disabled={busy} className="w-full">
          ❤️ Смотрим!
        </Button>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={onSkip} disabled={busy} className="flex-1">
            🔄 Не сегодня
          </Button>
          <Button variant="ghost" onClick={onRemove} disabled={busy} className="flex-1">
            ❌ Убрать
          </Button>
        </div>
      </div>
    </div>
  );
}
