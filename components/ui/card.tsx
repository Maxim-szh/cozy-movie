import { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl2 bg-warm-white/90 shadow-soft border border-blush/60 p-4 backdrop-blur-sm transition-transform duration-200',
        className
      )}
      {...props}
    />
  );
}

export function StickerBadge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-gold-gradient px-3 py-1 text-sm font-semibold text-cocoa sticker',
        className
      )}
      {...props}
    />
  );
}
