import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Returns the movie's real poster URL if it has one, or a generated
 * gradient placeholder with the title on it otherwise (used for manually
 * added movies without a poster). */
export function posterOrPlaceholder(posterUrl: string | null, title: string): string {
  if (posterUrl) return posterUrl;

  const short = title.length > 28 ? `${title.slice(0, 26)}…` : title;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#E0895C"/>
        <stop offset="55%" stop-color="#C2586A"/>
        <stop offset="100%" stop-color="#9B6B9E"/>
      </linearGradient>
    </defs>
    <rect width="300" height="450" fill="url(#g)"/>
    <text x="150" y="225" font-family="sans-serif" font-size="22" font-weight="700" fill="#FFFDFA" text-anchor="middle" dominant-baseline="middle">${escapeXml(short)}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
}

export function formatYear(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const year = Number(dateStr.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}
