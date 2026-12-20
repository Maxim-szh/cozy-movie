import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { getPoster, localPoster, withLocalPoster, allowPreview, canPreview } from '../lib/poster-store';
import type { Movie } from '../types/domain';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  mkdir: vi.fn(),
  writeFile: vi.fn(),
  rename: vi.fn(),
}));

const original = { kp_id: 17, source: 'kinopoisk', poster_url: 'https://kinopoiskapiunofficial.tech/images/posters/kp/17.jpg' } as Movie;

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('poster archive', () => {
  it('keeps the original and only rewrites known poster paths', () => {
    expect(withLocalPoster(original).poster_url).toBe('/api/posters/17');
    expect(original.poster_url).toMatch(/^https:/);
    expect(localPoster({ ...original, source: 'manual' })).toBeNull();
    expect(localPoster({ ...original, kp_id: 18 })).toBeNull();
    expect(localPoster({ ...original, poster_url: null })).toBe('/api/posters/17');
    expect(localPoster({ ...original, poster_url: 'https://other.invalid/art.jpg' })).toBeNull();
  });

  it('only admits recent catalog previews', () => {
    expect(canPreview(723)).toBe(false);
    allowPreview(723);
    expect(canPreview(723)).toBe(true);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60_000);
    expect(canPreview(723)).toBe(false);
    clock.mockRestore();
  });

  it('reads archived artwork without any network requests', async () => {
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    const poster = Buffer.from('local');
    vi.mocked(readFile).mockResolvedValue(poster);
    expect(await getPoster(17)).toEqual(poster);
    expect(network).not.toHaveBeenCalled();
  });

  it('does not follow a redirect outside the catalog hosts', async () => {
    vi.mocked(readFile).mockRejectedValue({ code: 'ENOENT' });
    const network = vi.fn().mockResolvedValue(Response.redirect('https://unrelated.invalid/'));
    vi.stubGlobal('fetch', network);
    await expect(getPoster(17)).rejects.toThrow('poster_unavailable');
    expect(network).toHaveBeenCalledTimes(1);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('shares one download and commits a complete JPEG atomically', async () => {
    vi.mocked(readFile).mockRejectedValue({ code: 'ENOENT' });
    const bytes = new Uint8Array(1500);
    bytes.set([255, 216]);
    bytes.set([255, 217], bytes.length - 2);
    const network = vi.fn().mockResolvedValue(new Response(bytes, { headers: { 'Content-Type': 'image/jpeg' } }));
    vi.stubGlobal('fetch', network);
    const [first, second] = await Promise.all([getPoster(17), getPoster(17)]);
    expect(first).toBe(second);
    expect(network).toHaveBeenCalledTimes(1);
    expect(rename).toHaveBeenCalledWith(expect.stringMatching(/\.tmp$/), expect.stringMatching(/kp-17\.jpg$/));
  });
});
