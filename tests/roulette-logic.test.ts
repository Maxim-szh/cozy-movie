import { describe, it, expect } from 'vitest';
import {
  isSpinnable,
  nextTurnMember,
  isFavorite,
  kinopoiskDuplicateKey,
  averageRating,
  skipWeight,
  excludeLastPick,
  weightedPick,
  pickRouletteMovie,
} from '@/lib/roulette-logic';

describe('isSpinnable', () => {
  it('only active movies are spinnable', () => {
    expect(isSpinnable({ status: 'active' })).toBe(true);
    for (const status of ['watching', 'watched', 'rejected', 'archived'] as const) {
      expect(isSpinnable({ status })).toBe(false);
    }
  });
});

describe('nextTurnMember', () => {
  it('alternates between the two members', () => {
    const ids: [string, string] = ['a', 'b'];
    expect(nextTurnMember(ids, 'a')).toBe('b');
    expect(nextTurnMember(ids, 'b')).toBe('a');
  });

  it('defaults to the first member when turn is unset', () => {
    expect(nextTurnMember(['a', 'b'], null)).toBe('a');
  });
});

describe('isFavorite', () => {
  const memberIds = ['a', 'b'];

  it('requires BOTH members to have rated the movie', () => {
    expect(isFavorite({ ratings: [{ member_id: 'a', rating: 10 }], memberIds, threshold: 8 })).toBe(false);
  });

  it('requires every rating to meet the threshold', () => {
    expect(
      isFavorite({
        ratings: [
          { member_id: 'a', rating: 9 },
          { member_id: 'b', rating: 7 },
        ],
        memberIds,
        threshold: 8,
      })
    ).toBe(false);
  });

  it('is true when both ratings meet the threshold', () => {
    expect(
      isFavorite({
        ratings: [
          { member_id: 'a', rating: 8 },
          { member_id: 'b', rating: 9 },
        ],
        memberIds,
        threshold: 8,
      })
    ).toBe(true);
  });

  it('is false with no members in the room', () => {
    expect(isFavorite({ ratings: [], memberIds: [], threshold: 8 })).toBe(false);
  });
});

describe('kinopoiskDuplicateKey', () => {
  it('differs per member so both partners can add the same Kinopoisk movie', () => {
    const keyA = kinopoiskDuplicateKey('memberA', 550);
    const keyB = kinopoiskDuplicateKey('memberB', 550);
    expect(keyA).not.toBe(keyB);
  });

  it('is stable for the same inputs', () => {
    expect(kinopoiskDuplicateKey('memberA', 550)).toBe(kinopoiskDuplicateKey('memberA', 550));
  });
});


describe('averageRating', () => {
  it('returns null for no ratings', () => {
    expect(averageRating([])).toBeNull();
  });

  it('averages multiple ratings', () => {
    expect(averageRating([{ rating: 8 }, { rating: 10 }])).toBe(9);
  });
});

describe('skipWeight', () => {
  it('gives a fresh movie full weight', () => {
    expect(skipWeight(0)).toBe(1);
  });

  it('halves the weight per skip', () => {
    expect(skipWeight(1)).toBe(0.5);
    expect(skipWeight(2)).toBe(0.25);
  });

  it('never goes negative for a negative count', () => {
    expect(skipWeight(-3)).toBe(1);
  });
});

describe('excludeLastPick', () => {
  const movies = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('removes the last-picked movie when others remain', () => {
    expect(excludeLastPick(movies, 'b').map((m) => m.id)).toEqual(['a', 'c']);
  });

  it('keeps everything when there is nothing to exclude', () => {
    expect(excludeLastPick(movies, null)).toEqual(movies);
  });

  it('does not empty the pool when only the last pick remains', () => {
    expect(excludeLastPick([{ id: 'a' }], 'a')).toEqual([{ id: 'a' }]);
  });

  it('falls back to the full pool if exclusion would empty it', () => {
    const single = [{ id: 'only' }];
    expect(excludeLastPick(single, 'only')).toEqual(single);
  });
});

describe('weightedPick', () => {
  it('returns null for an empty pool', () => {
    expect(weightedPick([], () => 1)).toBeNull();
  });

  it('always returns the only candidate with weight > 0', () => {
    expect(weightedPick(['x'], () => 1, () => 0.999)).toBe('x');
  });

  it('picks proportionally to weight (low roll -> first item)', () => {
    const items = ['a', 'b'];
    // weights [1, 3], total 4: a roll of 0.1*4=0.4 lands inside a's [0,1) slice.
    expect(weightedPick(items, (i) => (i === 'a' ? 1 : 3), () => 0.1)).toBe('a');
    // a roll of 0.9*4=3.6 lands inside b's [1,4) slice.
    expect(weightedPick(items, (i) => (i === 'a' ? 1 : 3), () => 0.9)).toBe('b');
  });

  it('falls back to a uniform pick when every weight is zero', () => {
    expect(weightedPick(['a', 'b', 'c'], () => 0, () => 0.5)).toBe('b');
  });
});

describe('pickRouletteMovie', () => {
  const movies = [
    { id: 'a', skipped_count: 0 },
    { id: 'b', skipped_count: 5 },
    { id: 'c', skipped_count: 0 },
  ];

  it('never returns the last-picked movie when alternatives exist', () => {
    for (let i = 0; i < 20; i++) {
      const picked = pickRouletteMovie(movies, 'a', Math.random);
      expect(picked?.id).not.toBe('a');
    }
  });

  it('can still return the only candidate available', () => {
    expect(pickRouletteMovie([movies[0]!], 'a', Math.random)?.id).toBe('a');
  });

  it('heavily-skipped movies are picked far less often over many spins', () => {
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
    let seed = 1;
    const rng = () => {
      // Simple deterministic PRNG so the test is stable across runs.
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (let i = 0; i < 2000; i++) {
      const picked = pickRouletteMovie(movies, null, rng);
      if (picked) counts[picked.id] = (counts[picked.id] ?? 0) + 1;
    }
    const a = counts.a ?? 0;
    const b = counts.b ?? 0;
    const c = counts.c ?? 0;
    expect(b).toBeLessThan(a / 4);
    expect(b).toBeLessThan(c / 4);
  });
});
