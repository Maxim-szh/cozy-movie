import type { Movie, RouletteMode } from '@/types/domain';

export type Spin = { id: string; start: number; movie: Movie; movieId: string; mode: RouletteMode; ids: string[] };
type Feed = { spin?: Spin; listeners: Set<(data: string) => void> };
const host = globalThis as typeof globalThis & { cozyFeed?: Feed };
export const feed = host.cozyFeed ??= { listeners: new Set() } as Feed;

export function currentSpin() {
  const spin = feed.spin;
  return spin && Date.now() < spin.start + 3400 ? spin : undefined;
}

export function message(closed?: string) {
  return 'data: ' + JSON.stringify({ latest: feed.spin?.id, spin: currentSpin(), now: Date.now(), closed }) + '\n\n';
}

export function notify(movieId?: string) {
  const closed = movieId && feed.spin?.movieId === movieId ? feed.spin.id : undefined;
  if (closed) feed.spin = undefined;
  const data = message(closed);
  for (const send of feed.listeners) send(data);
}
