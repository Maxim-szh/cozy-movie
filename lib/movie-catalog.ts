import { searchKinopoiskMovies } from './kinopoisk';

export interface CatalogEntry {
  id: string;
  title: string;
  alternativeTitle?: string | null;
  year: number | null;
  posterUrl: string | null;
  previewUrl?: string | null;
  rating: number | null;
  minutes?: number | null;
  genres?: string | null;
  kpId?: number;
}

export interface MovieCatalog {
  search(query: string): Promise<CatalogEntry[]>;
}

export const movieCatalog: MovieCatalog = {
  async search(query) {
    const results = await searchKinopoiskMovies(query);
    return results.map(movie => ({ ...movie, id: `kp:${movie.kpId}` }));
  },
};
