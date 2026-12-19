import { notify } from '@/lib/live';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, newId } from '@/lib/db';

const bodySchema = z.object({
  movieId: z.string().min(1),
  memberId: z.string().min(1),
  rating: z.number().int().min(1).max(10),
  note: z.string().trim().max(500).nullable().optional(),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const db = getDb();
  const { movieId, memberId, rating, note } = parsed.data;

  const existing = db
    .prepare('SELECT id FROM movie_ratings WHERE movie_id = ? AND member_id = ?')
    .get(movieId, memberId) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE movie_ratings SET rating = ?, note = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(rating, note ?? null, existing.id);
    const updated = db.prepare('SELECT * FROM movie_ratings WHERE id = ?').get(existing.id);
    notify();
    return NextResponse.json({ rating: updated });
  }

  const id = newId();
  db.prepare(
    `INSERT INTO movie_ratings (id, movie_id, member_id, rating, note) VALUES (?, ?, ?, ?, ?)`
  ).run(id, movieId, memberId, rating, note ?? null);

  const created = db.prepare('SELECT * FROM movie_ratings WHERE id = ?').get(id);
  notify();
  return NextResponse.json({ rating: created });
}
