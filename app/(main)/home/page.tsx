'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { Card } from '@/components/ui/card';
import { Companion } from '@/components/characters/companion';
import { RouletteWheel } from '@/components/roulette/roulette-wheel';
import { ResultScreen } from '@/components/roulette/result-screen';
import { PageScroll } from '@/components/layout/page-scroll';
import type { Movie, RouletteMode } from '@/types/domain';

type Phase = 'idle' | 'spinning' | 'result';

export default function HomePage() {
  const { memberId } = useActiveProfile();
  const { state, members, movies, loading, refresh, spin, acceptSpin } = useAppData();

  const [phase, setPhase] = useState<Phase>('idle');
  const [candidates, setCandidates] = useState<Pick<Movie, "id">[]>([]);
  const [resultMovie, setResultMovie] = useState<Movie | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<RouletteMode>('both');
  const pendingSpin = useRef(false);

  const me = members.find((m) => m.id === memberId);
  const partner = members.find((m) => m.id !== memberId);
  const currentTurnMember = members.find((m) => m.id === state?.current_turn_member_id);
  const isMyTurn = currentTurnMember?.id === memberId;

  const targetMemberMovies = useMemo(
    () => movies.filter((m) => m.added_by === currentTurnMember?.id && m.status === 'active'),
    [movies, currentTurnMember]
  );
  const bothActiveMovies = useMemo(() => movies.filter((m) => m.status === 'active'), [movies]);
  const previewMovies = mode === 'both' ? bothActiveMovies : targetMemberMovies;

  const applied = useRef('');
  useEffect(() => {
    if (!spin) {
      setPhase('idle');
      setResultMovie(null);
      return;
    }
    if (loading || applied.current === spin.id || performance.now() > spin.start + 3400) return;
    applied.current = spin.id;
    setMode(spin.mode);
    setError(null);
    setCandidates(spin.ids.map(id => ({ id })));
    setResultMovie(spin.movie);
    setPhase('spinning');
  }, [spin, loading]);

  async function startSpin() {
    if (pendingSpin.current || phase !== 'idle' || !previewMovies.length) return;
    pendingSpin.current = true;
    setError(null);
    setResultMovie(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('/api/roulette/spin', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, targetMemberId: mode === 'turn' ? currentTurnMember?.id : undefined }),
      });
      const data = await response.json();
      const picked: Movie | undefined = data.movie ?? previewMovies.find(movie => movie.id === data.movieId);
      if (!response.ok || !picked || picked.id !== data.movieId) {
        setError(data.error === 'not_your_turn'
          ? 'Очередь уже перешла. Обновляем список…'
          : 'Не удалось выбрать фильм. Проверьте список и попробуйте ещё раз.');
        return;
      }
      acceptSpin(data, data.now);
    } catch {
      setError('Нет ответа от автомата. Проверьте соединение.');
    } finally {
      clearTimeout(timeout);
      pendingSpin.current = false;
      void refresh();
    }
  }


  async function updateResult(action: 'watching' | 'skip' | 'archived') {
    if (!resultMovie) return;
    setError(null);
    setBusy(true);
    try {
      const headers = { 'x-spin-id': applied.current, 'Content-Type': 'application/json' };
      const path = `/api/movies/${resultMovie.id}`;
      const response = action === 'skip'
        ? await fetch(`${path}/skip`, { method: 'POST', headers })
        : await fetch(path, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ status: action }),
          });
      if (response.status === 409) { setPhase('idle'); return; }
      if (!response.ok) throw new Error('save_failed');
      await refresh();
      setPhase('idle');
      setResultMovie(null);
    } catch {
      setError('Не удалось сохранить изменение. Проверьте связь и попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !me) {
    return (
      <PageScroll>
        <p className="py-10 text-center text-cocoa-light">Загружаем ваше кино 🍿</p>
      </PageScroll>
    );
  }

  if (phase === 'result' && resultMovie) {
    return (
      <PageScroll className="max-w-[600px] px-3 pt-3">
        <AnimatePresence mode="wait">
          <motion.div key="result" initial={{ scale: 0.99 }} animate={{ opacity: 1, scale: 1 }}>
            <Card className="gradient-border py-10">
              <div className="cozy-pair flex justify-center gap-4"><Companion avatarKey={me.avatar_key} party/>{partner&&<Companion avatarKey={partner.avatar_key} party/>}</div>
              <ResultScreen
                movie={resultMovie}
                addedByMember={members.find((m) => m.id === resultMovie.added_by)}
                onWatchNow={() => updateResult('watching')}
                onSkip={() => updateResult('skip')}
                onRemove={() => updateResult('archived')}
                busy={busy}
                error={error}
              />
            </Card>
          </motion.div>
        </AnimatePresence>
      </PageScroll>
    );
  }

  return (
    <main className="mx-auto h-full max-w-[660px] overflow-hidden md:py-3">
      <RouletteWheel
        heading={
          <div className="cozy-pair flex items-center justify-center gap-3 text-center text-[#fff5dd]">
            <Companion avatarKey={me.avatar_key} party={phase==='spinning'} />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Наше кино</h1>
              <p className="truncate text-sm font-medium text-[#ffe0bb]">
                {mode === 'both' ? 'Выбираем вместе' : isMyTurn ? 'Твоя очередь' : `Выбирает ${currentTurnMember?.name ?? 'партнёр'}`}
              </p>
            </div>
            <Companion avatarKey={partner?.avatar_key ?? 'sky'} party={phase==='spinning'} />
          </div>
        }
        candidates={phase === 'spinning' ? candidates : previewMovies}
        spinning={phase === 'spinning'}
        startTime={spin?.start}
        poster={resultMovie?.poster_url}
        winnerId={resultMovie?.id}
        mode={mode}
        onModeChange={(next) => {
          setMode(next);
          setError(null);
        }}
        onSpinComplete={() => setPhase('result')}
        onStart={startSpin}
        errorMessage={error}
        soundEnabled={state?.sound_enabled ?? false}
      />
    </main>
  );
}
