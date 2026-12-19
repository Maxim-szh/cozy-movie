import type { Movie, MovieRating } from '@/types/domain';

/** A movie can only ever be spun by the roulette if it's still 'active'. */
export function isSpinnable(movie: Pick<Movie, 'status'>): boolean {
  return movie.status === 'active';
}

/** Picks the other member's id given the room's two member ids and the
 * current turn holder — pure so the turn-passing logic is unit-testable
 * without touching the database. */
export function nextTurnMember(memberIds: [string, string], currentTurnMemberId: string | null): string {
  const [a, b] = memberIds;
  if (currentTurnMemberId === a) return b;
  return a;
}

export interface FavoriteCheckInput {
  ratings: Pick<MovieRating, 'member_id' | 'rating'>[];
  memberIds: string[];
  threshold: number;
}

/** A watched movie counts as a "favorite" only when BOTH members have rated
 * it (not just one) and every rating meets or exceeds the threshold. */
export function isFavorite({ ratings, memberIds, threshold }: FavoriteCheckInput): boolean {
  if (memberIds.length === 0) return false;
  const ratingsByMember = new Map(ratings.map((r) => [r.member_id, r.rating]));
  return memberIds.every((id) => {
    const r = ratingsByMember.get(id);
    return r !== undefined && r >= threshold;
  });
}

/** Duplicate-prevention key for TMDB movies: same movie can exist once per
 * (room, member) but the same TMDB id may exist for both members. */
export function kinopoiskDuplicateKey(addedBy: string, kpId: number): string {
  return `${addedBy}:${kpId}`;
}

export function averageRating(ratings: Pick<MovieRating, 'rating'>[]): number | null {
  if (ratings.length === 0) return null;
  return ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
}

/** Turns a movie's skip count into a selection weight: a fresh movie has
 * weight 1, and each time it's been skipped roughly halves its chance of
 * being picked again relative to the others — enough to stop a repeatedly
 * skipped movie from dominating the same handful of spins, but never zero,
 * so nothing ever becomes permanently unpickable. */
export function skipWeight(skippedCount: number): number {
  return 1 / Math.pow(2, Math.max(0, skippedCount));
}

/** Excludes the most recently picked movie from the candidate pool before a
 * new spin, so the roulette can't land on literally the same movie twice
 * in a row. Only applied when there's something else to actually pick —
 * with a single candidate left, repeating it is the only option, not a bug
 * worth "fixing" by returning nothing. */
export function excludeLastPick<T extends { id: string }>(candidates: T[], lastPickedId: string | null): T[] {
  if (!lastPickedId || candidates.length <= 1) return candidates;
  const filtered = candidates.filter((c) => c.id !== lastPickedId);
  return filtered.length > 0 ? filtered : candidates;
}

/** Weighted random pick. `rng` defaults to `Math.random` but is injectable
 * so the behavior is deterministically unit-testable. Falls back to a
 * uniform pick if every weight comes out to (or below) zero, so a bug
 * upstream in weight calculation can't ever make selection throw or return
 * nothing when candidates do exist. */
export function weightedPick<T>(candidates: T[], weightOf: (item: T) => number, rng: () => number = Math.random): T | null {
  if (candidates.length === 0) return null;
  const weights = candidates.map(weightOf);
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (total <= 0) {
    return candidates[Math.floor(rng() * candidates.length)] ?? candidates[0]!;
  }
  let roll = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= Math.max(0, weights[i]!);
    if (roll <= 0) return candidates[i]!;
  }
  return candidates[candidates.length - 1]!;
}

/** The full pick step used by the spin API: exclude the last winner (when
 * possible), then weight what's left by skip history. Kept as one pure,
 * synchronous function so the route handler stays a thin DB shell around
 * logic that's actually unit-tested. */
export function pickRouletteMovie<T extends { id: string; skipped_count: number }>(
  candidates: T[],
  lastPickedId: string | null,
  rng: () => number = Math.random
): T | null {
  const pool = excludeLastPick(candidates, lastPickedId);
  return weightedPick(pool, (m) => skipWeight(m.skipped_count), rng);
}
