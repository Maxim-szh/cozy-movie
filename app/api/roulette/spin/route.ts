import { currentSpin, feed, notify } from '@/lib/live';
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { withLocalPoster } from '@/lib/poster-store';
import { pickRouletteMovie } from '@/lib/roulette-logic';
import type { Movie } from '@/types/domain';

const bodySchema = z.object({
  mode: z.enum(['turn', 'both']),
  targetMemberId: z.string().optional(),
});

/** better-sqlite3 is fully synchronous and single-threaded per process, and
 * this app runs as a single Next.js process on one machine — so a plain
 * `db.transaction()` here already gives us the same "no two spins can both
 * win" guarantee the old Postgres RPC needed a row lock for. No separate
 * mutex needed. */
export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const active = currentSpin();
  if (active) return NextResponse.json({ ...active, now: Date.now() });
  const mode = parsed.data.mode;
  const db = getDb();
  let ids: string[] = [];
  function announce(movie: Movie | null | undefined) {
    if (!movie) return NextResponse.json({ movieId: null });
    feed.spin = { id: randomUUID(), start: Date.now() + 180, movie: withLocalPoster(movie), movieId: movie.id, ids, mode };
    notify();
    return NextResponse.json({ ...feed.spin, now: Date.now() });
  }

  // Plain `ORDER BY RANDOM() LIMIT 1` treats every active movie as equally
  // likely forever, with no memory of what just came up — so with a modest
  // pool it's completely normal (not even unlucky) for the same handful of
  // movies to keep reappearing, and a movie you just skipped had exactly
  // the same odds of being served right back to you on the very next spin.
  // `pickRouletteMovie` (lib/roulette-logic.ts) fixes both: it excludes
  // whatever was picked last time, and weights the rest down by how many
  // times each has been skipped, so repeatedly-passed-on movies fade out
  // rather than dominating.
  function getLastPicked(): string | null {
    const row = db.prepare('SELECT last_picked_movie_id FROM app_state WHERE id = 1').get() as
      | { last_picked_movie_id: string | null }
      | undefined;
    return row?.last_picked_movie_id ?? null;
  }

  if (parsed.data.mode === 'both') {
    const spinBoth = db.transaction(() => {
      const pool = db.prepare(`SELECT * FROM movies WHERE status = 'active'`).all() as Movie[];
      ids = pool.map(item => item.id);
      const picked = pickRouletteMovie(pool, getLastPicked());
      if (picked) {
        db.prepare('UPDATE app_state SET last_picked_movie_id = ? WHERE id = 1').run(picked.id);
      }
      return picked;
    });
    const movie = spinBoth();
    return announce(movie);
  }

  const { targetMemberId } = parsed.data;
  if (!targetMemberId) {
    return NextResponse.json({ error: 'target_member_required' }, { status: 400 });
  }

  const spin = db.transaction(() => {
    const state = db.prepare('SELECT current_turn_member_id, last_picked_movie_id FROM app_state WHERE id = 1').get() as
      | { current_turn_member_id: string | null; last_picked_movie_id: string | null }
      | undefined;

    if (state?.current_turn_member_id !== targetMemberId) {
      throw new Error('not_your_turn');
    }

    const pool = db.prepare(`SELECT * FROM movies WHERE added_by = ? AND status = 'active'`).all(targetMemberId) as Movie[];
    ids = pool.map(item => item.id);
    const picked = pickRouletteMovie(pool, state?.last_picked_movie_id ?? null);

    const other = db.prepare('SELECT id FROM members WHERE id != ? LIMIT 1').get(targetMemberId) as
      | { id: string }
      | undefined;

    if (picked && other) {
      db.prepare('UPDATE app_state SET current_turn_member_id = ?, last_picked_movie_id = ? WHERE id = 1').run(other.id, picked.id);
    }

    return picked;
  });

  try {
    const movie = spin();
    return announce(movie);
  } catch (err) {
    if (err instanceof Error && err.message === 'not_your_turn') {
      return NextResponse.json({ error: 'not_your_turn' }, { status: 409 });
    }
    return NextResponse.json({ error: 'spin_failed' }, { status: 500 });
  }
}
