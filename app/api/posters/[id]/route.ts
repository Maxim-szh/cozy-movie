import { getDb } from '@/lib/db';
import { getPoster, localPoster, canPreview, download } from '@/lib/poster-store';
import type { Movie } from '@/types/domain';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== params.id) return new Response(null, { status: 404 });
  const rows = getDb().prepare('SELECT source, kp_id, poster_url FROM movies WHERE kp_id = ?').all(id) as Pick<Movie, 'source' | 'kp_id' | 'poster_url'>[];
  const archived = rows.some(localPoster);
  if (!archived && !canPreview(id)) return new Response(null, { status: 404 });
  try {
    const bytes = await (archived ? getPoster(id) : download(id));
    return new Response(new Uint8Array(bytes), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': archived ? 'private, max-age=86400' : 'private, max-age=600', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
