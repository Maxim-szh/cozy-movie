import { notify } from '@/lib/live';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';

const patchSchema = z.object({
  soundEnabled: z.boolean().optional(),
  favoritesThreshold: z.number().int().min(1).max(10).optional(),
});

export async function PATCH(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const db = getDb();
  const sets: string[] = [];
  const values: unknown[] = [];

  if (parsed.data.soundEnabled !== undefined) {
    sets.push('sound_enabled = ?');
    values.push(parsed.data.soundEnabled ? 1 : 0);
  }
  if (parsed.data.favoritesThreshold !== undefined) {
    sets.push('favorites_threshold = ?');
    values.push(parsed.data.favoritesThreshold);
  }

  if (sets.length === 0) {
    return NextResponse.json({ error: 'nothing_to_update' }, { status: 400 });
  }

  db.prepare(`UPDATE app_state SET ${sets.join(', ')} WHERE id = 1`).run(...values);
  notify();
  return NextResponse.json({ ok: true });
}
