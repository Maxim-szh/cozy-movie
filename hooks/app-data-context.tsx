'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppState, Member, Movie, MovieRating } from '@/types/domain';

import type { Spin } from '@/lib/live';

interface AppData {
  spin: Spin | null;
  acceptSpin: (spin: Spin, now: number) => void;
  state: AppState | null;
  members: Member[];
  movies: Movie[];
  ratings: MovieRating[];
  loading: boolean;
  disconnected: boolean;
  refresh: () => Promise<void>;
}

const AppDataContext = createContext<AppData | null>(null);

function useAppDataInternal(pollMs: number, enabled = true): AppData {
  const [spin, setSpin] = useState<Spin | null>(null);
  const lastSpin = useRef(0);
  const acceptSpin = useCallback((event: Spin, now: number) => {
    if (!event.id || event.start <= lastSpin.current) return;
    lastSpin.current = event.start;
    setSpin({ ...event, start: performance.now() + event.start - now });
  }, []);
  const [state, setState] = useState<AppState | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [ratings, setRatings] = useState<MovieRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [disconnected, setDisconnected] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const queuedRefresh = useRef<Promise<void> | null>(null);
  const lastRaw = useRef<{ state?: string; members?: string; movies?: string; ratings?: string }>({});

  const fetchSnapshot = useCallback(async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('/api/snapshot', { cache: 'no-store', signal: controller.signal });
      if (!res.ok) throw new Error('snapshot_failed');
      const data = await res.json();
      setDisconnected(false);

      // Only touch state that actually changed, so unrelated components
      // don't re-render (and don't re-flicker) on every poll tick.
      const stateRaw = JSON.stringify(data.state ?? null);
      if (stateRaw !== lastRaw.current.state) {
        lastRaw.current.state = stateRaw;
        setState(data.state ?? null);
      }
      const membersRaw = JSON.stringify(data.members ?? []);
      if (membersRaw !== lastRaw.current.members) {
        lastRaw.current.members = membersRaw;
        setMembers(data.members ?? []);
      }
      const moviesRaw = JSON.stringify(data.movies ?? []);
      if (moviesRaw !== lastRaw.current.movies) {
        lastRaw.current.movies = moviesRaw;
        setMovies(previous=>{
          const byId=new Map(previous.map(m=>[m.id,m]));
          return (data.movies??[]).map((m:Movie)=>{
            const old=byId.get(m.id);
            return old && JSON.stringify(old)===JSON.stringify(m) ? old : m;
          });
        });
      }
      const ratingsRaw = JSON.stringify(data.ratings ?? []);
      if (ratingsRaw !== lastRaw.current.ratings) {
        lastRaw.current.ratings = ratingsRaw;
        setRatings(data.ratings ?? []);
      }
    } catch {
      setDisconnected(true);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  const startRefresh = useCallback(() => {
    const request = fetchSnapshot().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = request;
    return request;
  }, [fetchSnapshot]);

  const refresh = useCallback(() => {
    if (!inFlight.current) return startRefresh();
    if (!queuedRefresh.current) {
      queuedRefresh.current = inFlight.current.then(() => {
        queuedRefresh.current = null;
        return startRefresh();
      });
    }
    return queuedRefresh.current;
  }, [startRefresh]);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    const refreshVisible = () => {
      if (document.visibilityState === 'visible' && !inFlight.current) void startRefresh();
    };
    const source = typeof EventSource === 'undefined' ? null : new EventSource('/api/events');
    if (source) source.onmessage = ({ data }) => {
      const event = JSON.parse(data);
      if (event.spin) acceptSpin(event.spin, event.now);
      else setSpin(prev => event.closed === prev?.id || event.latest !== prev?.id ? null : prev);
      void refresh();
    };
    let ticks = 0;
    const interval = setInterval(() => {
      if (source?.readyState !== 1 || ++ticks % 10 === 0) refreshVisible();
    }, pollMs);
    const onResume = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('online', onResume);
    window.addEventListener('pageshow', onResume);
    return () => {
      source?.close();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('online', onResume);
      window.removeEventListener('pageshow', onResume);
    };
  }, [pollMs, enabled, refresh, startRefresh, acceptSpin]);

  return { spin, acceptSpin, state, members, movies, ratings, loading, refresh, disconnected };
}

/** Wrap the authenticated part of the app once (see (main)/layout.tsx) so
 * every page shares one fetch/poll cycle instead of starting its own. */
export function AppDataProvider({ children, pollMs = 3000 }: { children: React.ReactNode; pollMs?: number }) {
  const data = useAppDataInternal(pollMs);
  return (
    <AppDataContext.Provider value={data}>
      {children}
      {data.disconnected && (
        <div role="status" className="fixed inset-x-0 top-[env(safe-area-inset-top)] z-[60] bg-cocoa px-3 py-2 text-center text-sm text-cream">
          Нет связи с сервером. <button className="font-bold underline" onClick={data.refresh}>Обновить</button>
        </div>
      )}
    </AppDataContext.Provider>
  );
}

/** Reads the shared data from the nearest AppDataProvider. Falls back to
 * its own independent poll if no provider is present (e.g. the profile
 * picker at "/", which renders outside the (main) layout). */
export function useAppData(pollMs = 3000): AppData {
  const ctx = useContext(AppDataContext);
  const standalone = useAppDataInternal(pollMs, !ctx);
  return ctx ?? standalone;
}
