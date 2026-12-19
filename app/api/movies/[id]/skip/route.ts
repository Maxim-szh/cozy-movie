import { notify, feed } from '@/lib/live';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const spinId = _request.headers.get('x-spin-id');
  if (spinId && (spinId !== feed.spin?.id || params.id !== feed.spin.movieId)) {
    return NextResponse.json({ error: 'spin_closed' }, { status: 409 });
  }
  const db = getDb();

  const doSkip = db.transaction(() => {
    db.prepare('UPDATE movies SET skipped_count = skipped_count + 1 WHERE id = ?').run(params.id);

    const state = db.prepare('SELECT current_turn_member_id FROM app_state WHERE id = 1').get() as
      | { current_turn_member_id: string | null }
      | undefined;

    const other = db
      .prepare('SELECT id FROM members WHERE id != ? LIMIT 1')
      .get(state?.current_turn_member_id ?? '') as { id: string } | undefined;

    if (other) {
      db.prepare('UPDATE app_state SET current_turn_member_id = ? WHERE id = 1').run(other.id);
    }
  });

  doSkip();
  notify(params.id);
  return NextResponse.json({ ok: true });
}
