'use client';

import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { PosterImage } from '@/components/ui/poster-image';
import { cn } from '@/lib/utils';
import type { CatalogEntry } from '@/lib/movie-catalog';

interface Props {
  memberId: string;
  together?: boolean;
  onClose: () => void;
  onAdded: () => void;
}

export function AddMovieModal({ memberId, together, onClose, onAdded }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogEntry[]>([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | number | null>(null);
  const [added, setAdded] = useState<{ title: string; posterUrl: string | null } | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualYear, setManualYear] = useState('');
  const [manualPoster, setManualPoster] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Focusing immediately (a plain `autoFocus`) popped the keyboard open at
  // the exact same moment the sheet was still spring-animating into place —
  // two animations landing on top of each other read as one jerky, uneven
  // motion instead of a single smooth entrance. Waiting until the sheet's
  // own entrance animation has essentially settled lets the keyboard's
  // slide-up happen on its own, afterwards, as a second clearly separate
  // (and individually smooth) motion.
  useEffect(() => {
    // `preventScroll: true` is the actual fix for the sheet "flying" up the
    // instant it opens: without it, the browser's default response to a
    // newly-focused input is to scroll whatever ancestor is scrollable
    // (here, this sheet's own `overflow-y-auto` container) so the input is
    // in view — which, on a sheet that's still spring-animating into
    // position, reads as the whole thing suddenly rocketing upward instead
    // of sliding in gently. The visualViewport effect below already keeps
    // the sheet correctly sized above the keyboard, so this native scroll
    // was never actually needed.
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const t = setTimeout(() => searchInputRef.current?.focus({ preventScroll: true }), 260);
    return () => clearTimeout(t);
  }, []);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const overlay = overlayRef.current;
    if (!viewport || !overlay) return;
    let frame = 0;
    let settled = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // iOS may pan the visual viewport while the keyboard is sliding.
        // Keep the entire sheet on screen even when innerHeight also shrinks.
        const focused = overlay.contains(document.activeElement) &&
          document.activeElement instanceof HTMLInputElement;
        const standalone = parseFloat(document.documentElement.style.getPropertyValue('--standalone-height')) || 0;
        const keyboard = viewport.height < Math.max(window.innerHeight, standalone) - 100 ||
          (focused && (viewport.offsetTop > 0 || viewport.height < window.innerHeight - 1));
        const top = keyboard ? Math.floor(viewport.offsetTop) + 'px' : '0px';
        const height = keyboard ? Math.ceil(viewport.height) + 'px' : 'var(--standalone-height, 100dvh)';
        overlay.toggleAttribute('data-keyboard', keyboard);
        if (overlay.style.top !== top) overlay.style.top = top;
        if (overlay.style.height !== height) overlay.style.height = height;
        clearTimeout(settled);
        settled = window.setTimeout(() => {
          const input = document.activeElement;
          if (!(input instanceof HTMLInputElement) || !overlay.contains(input)) return;
          const sheet = input.closest<HTMLElement>('.app-scroll');
          if (!sheet) return;
          const bounds = sheet.getBoundingClientRect();
          const field = input.getBoundingClientRect();
          if (field.bottom > bounds.bottom) sheet.scrollTop += field.bottom - bounds.bottom + 12;
          else if (field.top < bounds.top) sheet.scrollTop -= bounds.top - field.top + 12;
        }, 140);
      });
    };
    update();
    overlay.addEventListener('focusin', update);
    overlay.addEventListener('focusout', update);
    window.addEventListener('resize', update);
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settled);
      overlay.removeEventListener('focusin', update);
      overlay.removeEventListener('focusout', update);
      window.removeEventListener('resize', update);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    const term = query.trim();
    setSearchFailed(false);
    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/movies/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!res.ok) throw new Error('search_failed');
        const data = await res.json();
        if (!controller.signal.aborted) setResults(data.results ?? []);
      } catch {
        if (!controller.signal.aborted) { setResults([]); setSearchFailed(true); }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 400);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const closeTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function celebrateAndClose(title: string, posterUrl: string | null) {
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    setAdded({ title, posterUrl });
    onAdded();
    closeTimer.current = window.setTimeout(onClose, 950);
  }

  // A single click/tap on a result card adds it straight away — no separate
  // confirmation card to scroll down to first. That confirmation step was
  // the actual problem being reported: with the on-screen keyboard open,
  // the confirm card (and its Add button) ended up hidden below the fold,
  // so finding a movie meant an extra "now scroll down to actually add it"
  // step every single time. Adding immediately on click removes that step
  // entirely rather than trying to reposition around the keyboard.
  async function addFromCatalog(result: CatalogEntry) {
    setMessage(null);
    setAdding(result.id);
    const res = await fetch('/api/movies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addedBy: memberId,
        source: result.kpId ? 'kinopoisk' : 'manual',
        title: result.title,
        releaseYear: result.year,
        posterUrl: result.posterUrl,
        kpId: result.kpId,
        kpRating: result.rating,
        minutes: result.minutes,
        genres: result.genres,
      }),
    }).catch(() => null);
    if (res?.status === 409) {
      setAdding(null);
      setMessage('❤️ Этот фильм уже есть у тебя');
      return;
    }
    if (!res?.ok) {
      setAdding(null);
      setMessage('Не получилось добавить фильм. Попробуйте ещё раз.');
      return;
    }
    celebrateAndClose(result.title, result.kpId ? '/api/posters/' + result.kpId : result.posterUrl);
  }

  async function addManual() {
    if (!manualTitle.trim()) return;
    setMessage(null);
    setAdding('manual');
    const res = await fetch('/api/movies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addedBy: memberId,
        source: 'manual',
        title: manualTitle.trim(),
        releaseYear: manualYear ? Number(manualYear) : null,
        posterUrl: manualPoster.trim() || null,
      }),
    }).catch(() => null);
    if (!res?.ok) {
      setAdding(null);
      setMessage('Не получилось добавить фильм.');
      return;
    }
    celebrateAndClose(manualTitle.trim(), manualPoster.trim() || null);
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-cocoa/40" style={{ minHeight: 'var(--standalone-height, 100dvh)' }} onClick={onClose}>
      <div
        ref={overlayRef}
        style={{ height: 'var(--standalone-height, 100dvh)' }}
        className="film-viewport absolute inset-x-0 top-0 isolate flex items-end justify-center pt-[env(safe-area-inset-top)] md:items-center"
      >
      <motion.div
        initial={{ y: 18 }}
        animate={{ y: 0 }}
        exit={{ y: 18, opacity: 0 }}
        transition={{ duration: 0.19, ease: [0.2, 0.75, 0.25, 1] }}
        role="dialog"
        aria-label="Добавить фильм"
        aria-modal="true"
        className="app-scroll film-sheet pointer-events-auto max-h-full w-full max-w-2xl overflow-y-auto rounded-t-xl2 bg-cream pb-[env(safe-area-inset-bottom)] shadow-sticker md:max-h-[min(85dvh,100%)] md:rounded-xl2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-full">
            {added ? (
              <motion.div
                key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.05 }}
                className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border-4 border-warm-white shadow-glow"
              >
                <PosterImage posterUrl={added.posterUrl} title={added.title} eager className="h-full w-full" />
                <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-mint text-lg shadow-sticker">
                  ✓
                </span>
              </motion.div>
              <p className="font-display text-lg font-bold text-cocoa">Добавлено в «{together ? 'Хотим посмотреть' : 'Хочу посмотреть'}»!</p>
              <p className="line-clamp-1 max-w-xs text-sm text-cocoa-light">{added.title}</p>
            </motion.div>
          ) : (
            <motion.div key="form" className={manualMode ? 'p-5' : 'flex h-full flex-col p-5'}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-cocoa">+ Добавить фильм</h2>
                <button onClick={onClose} aria-label="Закрыть" className="rounded-full p-1 text-2xl leading-none text-cocoa-light transition-colors hover:bg-blush/60">
                  ✕
                </button>
              </div>

              {!manualMode ? (
                <>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg">🔍</span>
                    <input
                      ref={searchInputRef}
                      placeholder="Название фильма..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="w-full rounded-xl2 border border-blush bg-warm-white py-3 pl-11 pr-4 text-lg outline-none transition-shadow focus:shadow-glow"
                    />
                  </div>

                  <AnimatePresence>
                    {message && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-2 text-sm font-semibold text-accent"
                      >
                        {message}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <div aria-busy={searching} className="mt-3 min-h-[76px] flex-1 overflow-y-auto overscroll-contain">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {searching && results.length > 0 && <span role="status" className="sr-only">Обновляем результаты…</span>}
                      {query.trim().length < 2 && <div className="col-span-full grid place-items-center gap-3 py-8 text-center text-sm text-cocoa-light">
                        <svg aria-hidden width="54" height="54" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                          <path d="M6 17 40 9l2 7-34 8zm2 7h34v16H8zM15 15l7 6m4-9 7 6M16 28v8m8-8v8m8-8v8"/>
                        </svg>
                        Введите хотя бы две буквы названия
                      </div>}
                      {searching && !results.length &&
                        Array.from({ length: 6 }).map((_, i) => (
                          <div key={i} className="animate-pulse overflow-hidden rounded-xl border border-blush/60 bg-warm-white p-2">
                            <div className="aspect-[2/3] w-full rounded-lg bg-blush/60" />
                            <div className="mt-2 h-3 w-4/5 rounded bg-blush/60" />
                          </div>
                        ))}
                      {results.map((r) => {
                          const isAdding = adding === r.id;
                          return (
                            <button
                              key={r.id}
                              onClick={() => addFromCatalog(r)}
                              disabled={!!adding || searching}
                              className="group flex min-w-0 flex-col gap-1.5 rounded-xl border border-blush bg-warm-white p-2 text-left shadow-sm transition-shadow hover:shadow-glow"
                            >
                              <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-lg bg-blush/40">
                                <PosterImage
                                  posterUrl={r.posterUrl}
                                  catalogId={r.kpId}
                                  previewUrl={r.previewUrl}
                                  title={r.title}
                                  eager
                                  className="absolute inset-0"
                                  imgClassName="transition-transform duration-200 group-hover:scale-105"
                                />
                                <span
                                  className={cn(
                                    'absolute inset-0 flex items-center justify-center bg-cocoa/0 text-2xl opacity-0 transition-all duration-150 group-hover:bg-cocoa/20 group-hover:opacity-100',
                                    isAdding && 'bg-cocoa/25 opacity-100'
                                  )}
                                >
                                  {isAdding ? '⏳' : '+'}
                                </span>
                              </div>
                              <p className="line-clamp-2 min-h-[2em] text-xs font-semibold leading-tight text-cocoa">{r.title}</p>
                              <p className="text-[10px] text-cocoa-light">
                                {r.year ?? '—'} {r.rating ? `· ⭐ ${r.rating}` : ''}
                              </p>
                            </button>
                          );
                        })}
                      {!searching && query.trim().length >= 2 && results.length === 0 && (
                        <p className="col-span-full py-2 text-sm text-cocoa-light" role="status">
                          {searchFailed ? 'Поиск недоступен. Попробуйте позже или добавьте фильм вручную.' : 'Не нашли? Попробуйте добавить вручную ниже 👇'}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setManualMode(true)}
                    className="mt-4 text-sm font-semibold text-cocoa-light underline decoration-dotted transition-colors hover:text-accent"
                  >
                    Добавить вручную
                  </button>
                </>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-blush bg-blush/40">
                      {manualPoster.trim() ? (
                        <PosterImage posterUrl={manualPoster.trim()} title={manualTitle} eager className="h-full w-full" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-2xl">🎬</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <input
                        placeholder="Название *"
                        value={manualTitle}
                        onChange={(e) => setManualTitle(e.target.value)}
                        className="w-full rounded-xl2 border border-blush bg-warm-white px-4 py-3"
                      />
                    </div>
                  </div>
                  <input
                    placeholder="Год (необязательно)"
                    inputMode="numeric"
                    value={manualYear}
                    onChange={(e) => setManualYear(e.target.value.replace(/\D/g, ''))}
                    className="rounded-xl2 border border-blush bg-warm-white px-4 py-3"
                  />
                  <input
                    placeholder="Ссылка на постер (необязательно)"
                    value={manualPoster}
                    onChange={(e) => setManualPoster(e.target.value)}
                    className="rounded-xl2 border border-blush bg-warm-white px-4 py-3"
                  />
                  {message && <p className="text-sm font-semibold text-accent">{message}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => setManualMode(false)} className="shrink-0">
                      Назад к поиску
                    </Button>
                    <Button className="flex-1" onClick={addManual} disabled={!manualTitle.trim() || !!adding}>
                      {adding ? 'Добавляем...' : together ? '💛 Хотим посмотреть' : '💛 Хочу посмотреть'}
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </motion.div>
      </div>
    </div>
  );
}
