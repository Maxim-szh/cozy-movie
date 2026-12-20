import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Movie } from '@/types/domain';

const directory = path.join(process.cwd(), 'data', 'posters');
const maxBytes = 5 * 1024 * 1024;
const pending = new Map<number, Promise<Buffer>>();
const origins = new Set(['https://kinopoiskapiunofficial.tech', 'https://st.kp.yandex.net', 'https://avatars.mds.yandex.net']);

// Only IDs recently returned by the catalog may be fetched before saving.
// Search previews stay in the browser cache, never in the collection archive.
const host = globalThis as typeof globalThis & { cozyPreviewIds?: Map<number, number> };
const previews = host.cozyPreviewIds ??= new Map<number, number>();
export function allowPreview(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) return;
  previews.delete(id);
  previews.set(id, Date.now() + 15 * 60_000);
  while (previews.size > 512) previews.delete(previews.keys().next().value!);
}
export function canPreview(id: number) {
  return (previews.get(id) ?? 0) > Date.now();
}
export function localPoster(movie: Pick<Movie, 'source' | 'kp_id' | 'poster_url'>) {
  const id = movie.kp_id;
  if (movie.source !== 'kinopoisk' || !id || !Number.isSafeInteger(id) || id < 1) return null;
  if (movie.poster_url && ![
    `https://kinopoiskapiunofficial.tech/images/posters/kp/${id}.jpg`,
    `https://kinopoiskapiunofficial.tech/images/posters/kp_small/${id}.jpg`,
    `/api/posters/${id}`
  ].includes(movie.poster_url)) return null;
  return `/api/posters/${id}`;
}

export function withLocalPoster(movie: Movie) {
  const poster = localPoster(movie);
  return poster ? { ...movie, poster_url: poster } : movie;
}

export async function download(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) throw new RangeError("invalid_poster_id");
  let url = new URL(`https://kinopoiskapiunofficial.tech/images/posters/kp/${id}.jpg`);
  const signal = AbortSignal.timeout(6000);
  for (let hop = 0; hop < 4; hop++) {
    if (!origins.has(url.origin) || url.username || url.password) break;
    const response = await fetch(url, { signal, redirect: 'manual', cache: 'no-store' });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('image/jpeg')) break;
    const reader = response.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('poster_too_large');
      }
      parts.push(chunk.value);
    }
    const jpeg = Buffer.concat(parts);
    if (jpeg.length < 1024 || jpeg[0] !== 255 || jpeg[1] !== 216 || jpeg.at(-2) !== 255 || jpeg.at(-1) !== 217) break;
    return jpeg;
  }
  throw new Error('poster_unavailable');
}

async function load(id: number) {
  const file = path.join(directory, `kp-${id}.jpg`);
  try {
    return await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const bytes = await download(id);
  await mkdir(directory, { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, bytes, { flag: 'wx' });
  await rename(temporary, file);
  return bytes;
}

export function getPoster(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new RangeError('invalid_poster_id');
  const existing = pending.get(id);
  if (existing) return existing;
  const task = load(id).finally(() => pending.delete(id));
  pending.set(id, task);
  return task;
}
