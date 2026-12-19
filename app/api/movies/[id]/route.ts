import { notify, feed } from '@/lib/live';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';

const patchSchema = z.object({
  minutes: z.number().int().min(1).max(1440).nullable().optional(),
  genres: z.string().trim().max(300).nullable().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  releaseYear: z.number().int().min(1870).max(2100).nullable().optional(),
  posterUrl: z.string().max(500).nullable().optional(),
  together: z.boolean().optional(),
  status: z.enum(['active', 'watching', 'watched', 'rejected', 'archived']).optional(),
});

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const spinId = request.headers.get('x-spin-id');
  if (spinId && (spinId !== feed.spin?.id || params.id !== feed.spin.movieId)) {
    return NextResponse.json({ error: 'spin_closed' }, { status: 409 });
  }
  const db = getDb();
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const key of ['minutes','genres','together'] as const) {
    const value = parsed.data[key];
    if (value !== undefined) {
      sets.push(key+' = ?');
      values.push(typeof value === 'boolean' ? Number(value) : value);
    }
  }
  if (parsed.data.title !== undefined) {
    sets.push('title = ?');
    values.push(parsed.data.title);
  }
  if (parsed.data.releaseYear !== undefined) {
    sets.push('release_year = ?');
    values.push(parsed.data.releaseYear);
  }
  if (parsed.data.posterUrl !== undefined) {
    sets.push('poster_url = ?');
    values.push(parsed.data.posterUrl);
  }
  if (parsed.data.status !== undefined) {
    sets.push('status = ?');
    values.push(parsed.data.status);
    if (parsed.data.status === 'active') sets.push('watched_at = NULL', 'together = NULL');
    if (parsed.data.status === 'watched') {
      sets.push("watched_at = datetime('now')");
    }
    if (parsed.data.status === 'archived') {
      sets.push("archived_at = datetime('now')");
    }
  }
  sets.push("updated_at = datetime('now')");

  if (sets.length === 1) {
    return NextResponse.json({ error: 'nothing_to_update' }, { status: 400 });
  }

  values.push(params.id);
  db.prepare(`UPDATE movies SET ${sets.join(', ')} WHERE id = ?`).run(...values);

  const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(params.id);
  if (!movie) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  notify(params.id);
  return NextResponse.json({ movie });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const db = getDb();
  db.prepare('DELETE FROM movies WHERE id = ?').run(params.id);
  notify(params.id);
  return NextResponse.json({ ok: true });
}
