import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, newId } from '@/lib/db';
import { notify } from '@/lib/live';

const name = z.string().trim().min(1).max(40);
const schema = z.tuple([name, name]).refine(([a, b]) => a.toLowerCase() !== b.toLowerCase());

export async function POST(request: Request) {
  const names = schema.safeParse(await request.json().catch(() => null));
  if (!names.success) return NextResponse.json({ error: 'invalid_names' }, { status: 400 });
  const db = getDb();
  const created = db.transaction(() => {
    if (db.prepare('SELECT 1 FROM members LIMIT 1').get()) return false;
    const insert = db.prepare('INSERT INTO members (id, name, avatar_key, turn_order) VALUES (?, ?, ?, ?)');
    const first = newId();
    insert.run(first, names.data[0], 'amber', 1);
    insert.run(newId(), names.data[1], 'sky', 2);
    db.prepare('INSERT INTO app_state (id, current_turn_member_id) VALUES (1, ?)').run(first);
    return true;
  }).immediate();
  if (!created) return NextResponse.json({ error: 'already_configured' }, { status: 409 });
  notify();
  return NextResponse.json({ ok: true }, { status: 201 });
}
