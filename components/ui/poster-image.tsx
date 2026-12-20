'use client';

import { useState } from 'react';
import { posterOrPlaceholder } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface Props {
  posterUrl: string | null;
  title: string;
  catalogId?: number;
  previewUrl?: string | null;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}

function sources({ posterUrl, title, catalogId, previewUrl }: Props) {
  const local = posterUrl?.match(/^\/api\/posters\/(\d+)$/);
  const kp = catalogId || Number(local?.[1]);
  const options = kp ? [
    '/api/posters/' + kp,
    posterUrl,
    previewUrl,
    'https://kinopoiskapiunofficial.tech/images/posters/kp/' + kp + '.jpg',
    'https://kinopoiskapiunofficial.tech/images/posters/kp_small/' + kp + '.jpg',
  ] : [posterUrl];
  return [...new Set(options.filter((url): url is string => !!url)), posterOrPlaceholder(null, title)];
}

export function PosterImage(props: Props) {
  // Reset failure state only when the image changes, not on snapshot refresh.
  return <Artwork key={JSON.stringify([props.catalogId, props.posterUrl, props.previewUrl, props.title])} {...props} />;
}

function Artwork(props: Props) {
  const { title, className, imgClassName, eager } = props;
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const urls = sources(props);
  const src = urls[index];
  function fallback() {
    setIndex(i => i === index ? i + 1 : i);
  }
  return (
    <div className={cn('relative overflow-hidden bg-blush/40', className)}>
      {!loaded && src && <span aria-hidden className="poster-wait">✦</span>}
      {!src ? <span className="absolute inset-0 grid place-items-center p-2 text-center text-xs">{title}</span> :
        <img key={src} src={src} alt={title} referrerPolicy="no-referrer"
          style={{ opacity: loaded ? 1 : 0, transition: 'opacity 180ms ease, transform 200ms ease' }}
          loading={eager || index ? 'eager' : 'lazy'} decoding="async"
          className={cn('h-full w-full object-cover', imgClassName)}
          onLoad={event => {
            const img = event.currentTarget;
            if (img.naturalWidth < 12 || img.naturalHeight < 12) fallback();
            else setLoaded(true);
          }}
          onError={fallback}
        />}
    </div>
  );
}
