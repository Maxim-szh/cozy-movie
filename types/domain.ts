export type MovieStatus = 'active' | 'watching' | 'watched' | 'rejected' | 'archived';
export type MovieSource = 'kinopoisk' | 'manual';
export type AvatarKey = 'amber' | 'sky';

export interface Member {
  id: string;
  name: string;
  avatar_key: AvatarKey;
  turn_order: 1 | 2;
  created_at: string;
}

export interface AppState {
  current_turn_member_id: string | null;
  favorites_threshold: number;
  sound_enabled: boolean;
}

export interface Movie {
  id: string;
  added_by: string;
  kp_id: number | null;
  title: string;
  release_year: number | null;
  poster_url: string | null;
  kp_rating: number | null;
  source: MovieSource;
  status: MovieStatus;
  skipped_count: number;
  created_at: string;
  updated_at: string;
  watched_at: string | null;
  minutes?: number | null;
  genres?: string | null;
  together?: number | null;
  archived_at: string | null;
}

export interface MovieRating {
  id: string;
  movie_id: string;
  member_id: string;
  rating: number; // 1-10
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface KinopoiskSearchResult {
  minutes?: number | null;
  genres?: string | null;
  kpId: number;
  title: string;
  alternativeTitle: string | null;
  year: number | null;
  posterUrl: string | null;
  rating: number | null;
}

export type RouletteMode = 'turn' | 'both';

export interface AppSnapshot {
  state: AppState;
  members: Member[];
  movies: Movie[];
  ratings: MovieRating[];
}
