import type { KinopoiskSearchResult } from '@/types/domain';

const KP_BASE = 'https://kinopoiskapiunofficial.tech';

// Shape of one item in GET /api/v2.1/films/search-by-keyword's `films` array.
interface KpFilmRaw {
  filmLength?: string | number | null;
  genres?: { genre?: string }[];
  filmId: number;
  nameRu: string | null;
  nameEn: string | null;
  nameOriginal: string | null;
  year: string | null; // e.g. "2014" — sometimes empty string
  rating: string | null; // e.g. "8.6", "null", or "" depending on the film
  posterUrl: string | null;
  posterUrlPreview: string | null;
}

interface KpSearchResponse {
  keyword: string;
  pagesCount: number;
  films: KpFilmRaw[];
}

// Small in-memory cache so repeated identical searches don't re-hit the API
// (the unofficial API's free tier has a modest daily request quota).
const searchCache = new Map<string, { expires: number; results: KinopoiskSearchResult[] }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function runtime(input: KpFilmRaw['filmLength']) {
  const m = String(input).trim().match(/^(?:(\d{1,2}):([0-5]\d)|(\d{1,4}))$/);
  const n = m && (m[3] ? Number(m[3]) : Number(m[1])*60 + Number(m[2]));
  return n && n <= 1440 ? n : null;
}

function parseYear(year: string | null): number | null {
  if (!year) return null;
  const n = Number(year);
  return Number.isFinite(n) ? n : null;
}

function parseRating(rating: string | null): number | null {
  if (!rating || rating === 'null') return null;
  const n = Number(rating);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

export async function searchKinopoiskMovies(query: string): Promise<KinopoiskSearchResult[]> {
  const key = query.trim().toLowerCase();
  const cached = searchCache.get(key);
  if (cached && cached.expires > Date.now()) {
    return cached.results;
  }

  const apiKey = process.env.KINOPOISK_API_KEY;
  if (!apiKey) {
    throw new Error('KINOPOISK_API_KEY is not configured.');
  }

  const url = new URL(`${KP_BASE}/api/v2.1/films/search-by-keyword`);
  url.searchParams.set('keyword', query);
  url.searchParams.set('page', '1');

  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(7000),
    headers: { 'X-API-KEY': apiKey },
  });

  if (res.status === 429) {
    throw new Error('KP_RATE_LIMITED');
  }
  if (!res.ok) {
    throw new Error(`KP_ERROR_${res.status}`);
  }

  const data = (await res.json()) as KpSearchResponse;

  const results: KinopoiskSearchResult[] = (data.films ?? []).slice(0, 12).map((f) => ({
    kpId: f.filmId,
    title: f.nameRu ?? f.nameEn ?? f.nameOriginal ?? 'Без названия',
    alternativeTitle: f.nameOriginal ?? f.nameEn,
    year: parseYear(f.year),
    posterUrl: f.posterUrl || f.posterUrlPreview || null,
    previewUrl: f.posterUrlPreview || null,
    minutes: runtime(f.filmLength),
    genres: f.genres?.map(g=>g.genre).filter(Boolean).join(', ').slice(0,300) || null,
    rating: parseRating(f.rating),
  }));

  searchCache.set(key, { expires: Date.now() + CACHE_TTL_MS, results });
  return results;
}
