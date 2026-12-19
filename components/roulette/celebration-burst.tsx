'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { HeartSticker, StarSticker, PopcornSticker, TicketSticker } from '@/components/decor/stickers';

const PIECES = [HeartSticker, StarSticker, PopcornSticker, TicketSticker] as const;

/** Lightweight celebratory burst shown when a movie is chosen. Respects
 * prefers-reduced-motion via the global CSS override on animation-duration. */
export function CelebrationBurst() {
  const reduced = useReducedMotion();
  if (reduced) return null;
  const items = Array.from({ length: 14 }, (_, i) => i);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {items.map((i) => {
        const Piece = PIECES[i % PIECES.length]!;
        const left = 10 + ((i * 37) % 80);
        const delay = (i % 7) * 0.05;
        return (
          <motion.div
            key={i}
            className="absolute h-6 w-6"
            style={{ left: `${left}%`, top: '40%' }}
            initial={{ opacity: 0, y: 0, scale: 0.5, rotate: 0 }}
            animate={{ opacity: [0, 1, 0], y: -140 - (i % 4) * 20, scale: 1, rotate: 90 }}
            transition={{ duration: 1.1, delay, ease: 'easeOut' }}
          >
            <Piece className="h-full w-full" />
          </motion.div>
        );
      })}
    </div>
  );
}
