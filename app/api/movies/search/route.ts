import { NextResponse } from 'next/server';
import { movieCatalog } from '@/lib/movie-catalog';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') ?? '').trim();

  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }
  if (query.length > 100) {
    return NextResponse.json({ error: 'query_too_long' }, { status: 400 });
  }

  try {
    const results = await movieCatalog.search(query);
    return NextResponse.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    if (message === 'KP_RATE_LIMITED') {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    return NextResponse.json({ error: 'catalog_unavailable' }, { status: 502 });
  }
}
