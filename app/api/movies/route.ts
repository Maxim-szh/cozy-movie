import { notify } from '@/lib/live';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, newId } from '@/lib/db';
import { getPoster, localPoster, withLocalPoster } from '@/lib/poster-store';
import type { Movie } from '@/types/domain';

const addSchema = z.object({
  addedBy: z.string().min(1),
  source: z.enum(['kinopoisk', 'manual']),
  minutes: z.number().int().min(1).max(1440).nullable().optional(),
  genres: z.string().trim().max(300).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  releaseYear: z.number().int().min(1870).max(2100).nullable().optional(),
  posterUrl: z.string().max(500).nullable().optional(),
  kpId: z.number().int().nullable().optional(),
  kpRating: z.number().min(0).max(10).nullable().optional(),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = addSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const { addedBy, source, title, releaseYear, posterUrl, kpId, kpRating } = parsed.data;

  const member = db.prepare('SELECT id FROM members WHERE id = ?').get(addedBy);
  if (!member) {
    return NextResponse.json({ error: 'invalid_member' }, { status: 400 });
  }

  if (source === 'kinopoisk' && kpId) {
    const existing = db
      .prepare(`SELECT id FROM movies WHERE added_by = ? AND kp_id = ? AND status = 'active'`)
      .get(addedBy, kpId);
    if (existing) {
      return NextResponse.json({ error: 'already_in_collection' }, { status: 409 });
    }
  }

  const id = newId();
  try {
    db.prepare(
      `INSERT INTO movies (id, added_by, kp_id, title, release_year, poster_url, kp_rating, source, minutes, genres, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    ).run(id, addedBy, source === 'kinopoisk' ? kpId ?? null : null, title, releaseYear ?? null, posterUrl ?? null, kpRating ?? null, source, parsed.data.minutes ?? null, parsed.data.genres ?? null);
  } catch {
    return NextResponse.json({ error: 'already_in_collection' }, { status: 409 });
  }

  const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(id) as Movie;
  if (movie.kp_id && localPoster(movie)) {
    void getPoster(movie.kp_id).catch(() => undefined);
  }
  notify();
  return NextResponse.json({ movie: withLocalPoster(movie) });
}
