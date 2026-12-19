import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { withLocalPoster } from '@/lib/poster-store';
import type { Member, Movie, MovieRating, AppState } from '@/types/domain';

// Without this, Next.js statically pre-renders this GET handler at build
// time (it has no cookies/headers/searchParams to detect as "dynamic"), and
// serves that frozen snapshot forever — completely ignoring every write to
// the SQLite database that happens afterward.
export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getDb();

  const stateRow = db.prepare('SELECT * FROM app_state WHERE id = 1').get() as
    | { current_turn_member_id: string | null; favorites_threshold: number; sound_enabled: number }
    | undefined;

  const members = db.prepare('SELECT * FROM members ORDER BY turn_order').all() as Member[];
  const movies = db.prepare('SELECT * FROM movies ORDER BY created_at DESC').all() as Movie[];
  const ratings = db.prepare('SELECT * FROM movie_ratings').all() as MovieRating[];

  const state: AppState = {
    current_turn_member_id: stateRow?.current_turn_member_id ?? null,
    favorites_threshold: stateRow?.favorites_threshold ?? 8,
    sound_enabled: !!stateRow?.sound_enabled,
  };

  return NextResponse.json({ state, members, movies: movies.map(withLocalPoster), ratings });
}
