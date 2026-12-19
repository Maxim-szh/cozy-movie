'use client';

import { useCallback, useEffect, useRef } from 'react';

/** Tiny synthesized sound effects for the claw machine — a mechanical
 * "click" when the claw closes, and a bright ascending "chime" when the
 * prize lands. Generated on the fly with the Web Audio API, so there are
 * no audio files to ship or fetch (keeps the app fully offline-friendly).
 * No-ops entirely when `enabled` is false, and lazily creates the
 * AudioContext only on first real use (autoplay policies require a user
 * gesture anyway, which a START button tap satisfies). */
export function useClawSounds(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => () => {
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, [enabled]);

  function getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    if (ctxRef.current.state === 'suspended') void ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }

  function tone(freq: number, startAt: number, duration: number, type: OscillatorType, gainPeak: number) {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startAt);
    gain.gain.setValueAtTime(0, ctx.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startAt + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + startAt);
    osc.stop(ctx.currentTime + startAt + duration + 0.02);
  }

  const playClick = useCallback(() => {
    if (!enabled) return;
    // A short, dry mechanical click — two quick low thuds.
    tone(180, 0, 0.08, 'square', 0.06);
    tone(120, 0.05, 0.09, 'square', 0.05);
    for (let i = 0; i < 19; i++) {
      tone(104 + (i * 73) % 147, 0.09 * i + 0.02 * Math.sin(i), 0.075, 'triangle', 0.07);
    }
  }, [enabled]);

  const playChime = useCallback(() => {
    if (!enabled) return;
    // A bright little ascending arpeggio for the prize reveal.
    tone(94, 0, 0.14, 'triangle', 0.24);
    tone(523.25, 0, 0.22, 'sine', 0.16); // C5
    tone(659.25, 0.09, 0.22, 'sine', 0.16); // E5
    tone(783.99, 0.18, 0.32, 'sine', 0.18); // G5
  }, [enabled]);

  return { playClick, playChime, unlock: () => { if (enabled) getCtx(); } };
}
