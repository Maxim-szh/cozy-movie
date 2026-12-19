'use client';

import { useState } from 'react';
import { posterOrPlaceholder } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface Props {
  posterUrl: string | null;
  title: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}

/** A poster <img> that never "pops" or shows a blank box.
 *
 * Three real problems this fixes:
 *  1) Real posters load over the network and appear abruptly the instant
 *     they're done — with nothing behind them beforehand, that reads as a
 *     flash/flicker, especially on a slow connection. Keep the background stable during image decoding.
 *  2) Some poster URLs (particularly hotlink-protected CDNs) don't
 *     necessarily fail with a network error the browser can catch via
 *     `onError` — they can return a real 200 response with a tiny/blank
 *     placeholder image instead, which just looks like an empty picture.
 *     Checking `naturalWidth` once the image finishes loading catches that
 *     case too, and falls back to our own generated placeholder so there's
 *     never a truly empty poster slot.
 *  3) `loading="lazy"` decides whether to fetch an image based on the
 *     *browser's* layout viewport. Inside a just-opened modal — especially
 *     on an installed iOS PWA where the on-screen keyboard is also
 *     resizing that viewport at the same moment — that calculation can run
 *     before layout has actually settled and conclude the thumbnail isn't
 *     visible yet, so it never loads until something else (a scroll, a
 *     resize) happens to re-trigger it. That's what made posters "not show
 *     up when adding a movie, but show up fine everywhere else" — the grid
 *     everywhere else finishes its layout before the image tag exists.
 *     `eager` skips that guesswork for spots like this where the images
 *     are already on-screen and few enough that lazy-loading buys nothing. */
export function PosterImage({ posterUrl, title, className, imgClassName, eager }: Props) {
  const [loaded,setLoaded]=useState('');
  const initialSrc = posterOrPlaceholder(posterUrl, title);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = failedSrc === initialSrc ? posterOrPlaceholder(null, title) : initialSrc;
  function fallback() {
    setFailedSrc(initialSrc);
  }

  return (
    <div className={cn('relative overflow-hidden bg-blush/40', className)}>
      {loaded!==src && <span aria-hidden className="poster-wait">✦</span>}
      <img
        src={src}
        style={{opacity:loaded===src?1:0,transition:'opacity 240ms ease, transform 200ms ease'}}
        alt={title}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={cn('h-full w-full object-cover', imgClassName)}
        onLoad={(e) => {
          const img = e.currentTarget;
          setLoaded(src);
          // A "successfully loaded" 2x3px transparent pixel from a hotlink
          // guard is still technically a load, not an error — this is what
          // catches it.
          if (img.naturalWidth < 12 || img.naturalHeight < 12) {
            fallback();
            return;
          }
        }}
        onError={fallback}
      />
    </div>
  );
}
