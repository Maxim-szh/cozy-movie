import { getDb } from '@/lib/db';
import { getPoster, localPoster } from '@/lib/poster-store';
import type { Movie } from '@/types/domain';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== params.id) return new Response(null, { status: 404 });
  const rows = getDb().prepare('SELECT source, kp_id, poster_url FROM movies WHERE kp_id = ?').all(id) as Pick<Movie, 'source' | 'kp_id' | 'poster_url'>[];
  if (!rows.some(localPoster)) return new Response(null, { status: 404 });
  try {
    const bytes = await getPoster(id);
    return new Response(new Uint8Array(bytes), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
