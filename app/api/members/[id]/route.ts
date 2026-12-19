import { notify } from '@/lib/live';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  avatarKey: z.enum(['amber', 'sky']).optional(),
});

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const db = getDb();
  const sets: string[] = [];
  const values: unknown[] = [];

  if (parsed.data.name !== undefined) {
    sets.push('name = ?');
    values.push(parsed.data.name);
  }
  if (parsed.data.avatarKey !== undefined) {
    sets.push('avatar_key = ?');
    values.push(parsed.data.avatarKey);
  }

  if (sets.length === 0) {
    return NextResponse.json({ error: 'nothing_to_update' }, { status: 400 });
  }

  values.push(params.id);
  db.prepare(`UPDATE members SET ${sets.join(', ')} WHERE id = ?`).run(...values);

  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(params.id);
  notify();
  return NextResponse.json({ member });
}
