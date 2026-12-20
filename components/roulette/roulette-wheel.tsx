'use client';

import { PosterImage } from '@/components/ui/poster-image';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CelebrationBurst } from './celebration-burst';
import { useClawSounds } from '@/hooks/use-claw-sounds';
import type { Movie, RouletteMode } from '@/types/domain';
import { createCapsules, JAR_RADIUS, stepCapsules, type Capsule } from '@/lib/capsule-physics';

interface Props {
  heading: React.ReactNode;
  candidates: Pick<Movie, 'id'>[];
  startTime?: number;
  poster?: string | null;
  spinning: boolean;
  onSpinComplete: () => void;
  onStart: () => void;
  mode: RouletteMode;
  onModeChange: (mode: RouletteMode) => void;
  winnerId?: string;
  disabled?: boolean;
  errorMessage?: string | null;
  soundEnabled?: boolean;
}



// Two-tone gachapon capsule colors, all pulled from the app's own palette
// (as CSS custom-property names, resolved to actual `rgb()` strings at
// paint time — see `resolvePalette` below) so the jar automatically looks
// right in both light and dark mode, and canvas (which can't read CSS
// custom properties directly the way DOM elements can) still matches.
const CAPSULE_COLORS = [
  ['--c-accent-2', '--c-accent'],
  ['--c-gold', '--c-soft-peach'],
  ['--c-sky', '--c-lavender'],
  ['--c-plum', '--c-dusty-rose'],
  ['--c-lavender', '--c-muted-pink'],
  ['--c-mint', '--c-sky'],
  ['--c-dusty-rose', '--c-soft-peach'],
] as const;



function drawCapsule(ctx: CanvasRenderingContext2D, b: Capsule, colors: { top: string; bottom: string }) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle ?? 0);

  // Two-tone gachapon body.
  const body = ctx.createLinearGradient(0, -b.r, 0, b.r);
  body.addColorStop(0, colors.top);
  body.addColorStop(0.5, colors.top);
  body.addColorStop(0.52, colors.bottom);
  body.addColorStop(1, colors.bottom);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle='rgba(103,45,19,.22)';
  ctx.lineWidth=b.r*.045;
  ctx.beginPath();
  ctx.moveTo(-b.r,0);
  ctx.quadraticCurveTo(0,b.r*.1,b.r,0);
  ctx.stroke();
  ctx.rotate(-(b.angle ?? 0));
  const rim=ctx.createRadialGradient(-b.r*.26,-b.r*.28,b.r*.12,0,0,b.r);
  rim.addColorStop(0,'rgba(255,255,255,.2)');
  rim.addColorStop(.63,'rgba(255,255,255,0)');
  rim.addColorStop(.95,'rgba(78,29,14,.2)');
  rim.addColorStop(1,'rgba(255,231,173,.38)');
  ctx.fillStyle=rim;
  ctx.beginPath();
  ctx.arc(0,0,b.r,0,Math.PI*2);
  ctx.fill();
  // Glossy highlight.
  const shine = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.42, 0, -b.r * 0.35, -b.r * 0.42, b.r * 0.55);
  shine.addColorStop(0, 'rgba(255,255,255,0.85)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** A cozy "movie lottery jar" dressed entirely in the app's own palette,
 * adapting automatically to light/dark mode: cheerful colored capsules
 * (like a real gachapon/lottery machine) rather than real posters — real
 * posters here just meant broken/blank thumbnails whenever a poster
 * failed to load, which is worse than a plain colored ball. The capsules
 * are a genuine physics simulation (gravity, drag, collisions) drawn on a
 * canvas — they actually pile up and rest under their own weight, and
 * during a spin actually tumble and jostle from a real sideways shake
 * force rather than an animation faking the idea of motion. One capsule
 * gets steered out through the neck into the little display window below
 * once it's chosen. The winning movie is properly, server-decided (see
 * /api/roulette/spin) and revealed in full on the result screen right
 * after — this jar's only job is to be a fun few seconds of suspense
 * beforehand. */
export function RouletteWheel({
  heading,
  candidates,
  spinning,
  onSpinComplete,
  onStart,
  mode,
  onModeChange,
  winnerId, startTime, poster,
  disabled,
  errorMessage,
  soundEnabled,
}: Props) {
  const count = candidates.length;
  const spinStart = useRef(0);
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'dropping' | 'done'>('idle');
  const [ready, setReady] = useState(false);
  const [chosenColorIndex, setChosenColorIndex] = useState(0);
  const { playClick, playChime, unlock } = useClawSounds(!!soundEnabled);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const capsulesRef = useRef<Capsule[]>([]);
  const paletteRef = useRef<{ top: string; bottom: string }[]>([]);
  const momentum = useRef(0);
  const swipe = useRef<{ x: number; y: number; time: number } | null>(null);
  const phaseRef = useRef(phase);
  const wakeCanvasRef = useRef<() => void>(() => {});
  const exitRef = useRef<{ capsule: Capsule; startX: number; startY: number; startTime: number } | null>(null);
  const actions = useRef({ onSpinComplete, playClick, playChime });
  useEffect(() => {
    actions.current = { onSpinComplete, playClick, playChime };
  }, [onSpinComplete, playClick, playChime]);

  useEffect(() => {
    phaseRef.current = phase;
    wakeCanvasRef.current();
  }, [phase]);

  // Resolve the app's theme colors to real `rgb()` strings canvas can use,
  // redoing it whenever light/dark mode toggles (see hooks/use-theme.ts,
  // which flips a `dark` class on <html>).
  useEffect(() => {
    function resolvePalette() {
      const style = getComputedStyle(document.documentElement);
      const read = (name: string) => {
        const raw = style.getPropertyValue(name).trim();
        return raw ? `rgb(${raw.split(/\s+/).join(',')})` : '#cccccc';
      };
      paletteRef.current = CAPSULE_COLORS.map(([top, bottom]) => ({ top: read(top), bottom: read(bottom) }));
      wakeCanvasRef.current();
    }
    resolvePalette();
    const observer = new MutationObserver(resolvePalette);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pair=canvas.closest('.lm-body')?.querySelector<HTMLElement>('.cozy-pair');
    let frame = 0;
    let previous = 0;
    let settling = 0;
    function wake() {
      settling = 2;
      if (!frame) {
        previous = 0;
        frame = requestAnimationFrame(render);
      }
    }
    function resize() {
      if (!canvas) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (width && height && (width !== canvas.width || height !== canvas.height)) {
        canvas.width = width;
        canvas.height = height;
        wake();
      }
    }
    function render(now: number) {
      frame = 0;
      if (!ctx || !canvas || !canvas.width || !canvas.height) return;
      const delta = Math.min((now - (previous || now)) / 1000, 0.05);
      previous = now;
      const balls = capsulesRef.current;
      const shaking = phaseRef.current === 'shaking';
      const exit = exitRef.current;
      const progress = exit ? Math.min(1, Math.max(0, (now - exit.startTime) / 320)) : 0;
      const ease = progress * progress * (3 - 2 * progress);
      const spinTime = Math.max(0, now - spinStart.current) / 1000;
      if (shaking) {
        const ramp = Math.min(1, spinTime / 0.23);
        const coast = Math.min(1, Math.max(0, (1.8 - spinTime) / 0.38));
        momentum.current = (0.25 + 0.65 * ramp * (2 - ramp)) * (0.33 + 0.67 * coast);
      } else momentum.current *= Math.exp(-3.3 * delta);
      if (Math.abs(momentum.current) < 0.015) momentum.current = 0;
      stepCapsules(balls, delta, shaking, now / 1000, momentum.current);
      if(pair && (shaking||momentum.current||exit)){
        const target=exit?.capsule??balls.find(b=>!b.exiting);
        if(target){
          pair.style.setProperty('--look-x',target.x*.075+'px');
          pair.style.setProperty('--look-y',target.y*.05+'px');
        }
      } else if(pair?.style.getPropertyValue('--look-x')){
        pair.style.removeProperty('--look-x');
        pair.style.removeProperty('--look-y');
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      const scale = Math.min(canvas.width, canvas.height) / (2 * JAR_RADIUS);
      ctx.scale(scale, scale);
      const palette = paletteRef.current;

      for (const ball of balls) {
        if (ball.exiting) continue;
        drawCapsule(ctx, ball, palette[ball.colorIndex % palette.length]!);
      }
      if (exit && progress < 1) {
        const ball = exit.capsule;
        ball.x = exit.startX * (1 - ease);
        ball.y = exit.startY + (JAR_RADIUS - ball.r - exit.startY) * ease;
        ctx.globalAlpha = 1 - ease ** 3;
        drawCapsule(ctx, ball, palette[ball.colorIndex % palette.length]!);
      }
      ctx.restore();
      settling -= delta;
      if (shaking || (balls.length && settling > 0) || (exit && progress < 1)) {
        frame = requestAnimationFrame(render);
      }
    }
    function resume() {
      if (document.hidden) return;
      cancelAnimationFrame(frame);
      frame = 0;
      resize();
      wake();
    }
    wakeCanvasRef.current = wake;
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    resize();
    wake();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
      cancelAnimationFrame(frame);
      observer.disconnect();
      wakeCanvasRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    if (!spinning || capsulesRef.current.length !== count) {
      exitRef.current = null;
      capsulesRef.current = createCapsules(count);
      wakeCanvasRef.current();
    }
  }, [count, spinning]);

  useEffect(() => {
    if (!spinning) {
      setPhase('idle');
      setReady(false);
      return;
    }
    spinStart.current = startTime ?? performance.now();
    const offset = spinStart.current - performance.now();
    const begin = window.setTimeout(() => {
      setPhase('shaking');
      if (offset > -250) actions.current.playClick();
    }, Math.max(0, offset));
    const timer = window.setTimeout(() => setReady(true), Math.max(0, offset + 1800));
    return () => { clearTimeout(begin); clearTimeout(timer); };
  }, [spinning, startTime]);

  useEffect(() => {
    if (!spinning || !ready || !winnerId) return;
    const index = candidates.findIndex(movie => movie.id === winnerId);
    const chosen = capsulesRef.current[index];
    if (!chosen) {
      actions.current.onSpinComplete();
      return;
    }
    chosen.exiting = true;
    setChosenColorIndex(chosen.colorIndex);
    setPhase('dropping');
    exitRef.current = { capsule: chosen, startX: chosen.x, startY: chosen.y, startTime: performance.now() };
    wakeCanvasRef.current();
    const elapsed = startTime == null ? 1800 : performance.now() - startTime;
    const landing = window.setTimeout(() => {
      setPhase('done');
      navigator.vibrate?.(24);
      actions.current.playChime();
    }, Math.max(0, 2320 - elapsed));
    const finish = window.setTimeout(() => actions.current.onSpinComplete(), Math.max(0, 3400 - elapsed));
    return () => {
      clearTimeout(landing);
      clearTimeout(finish);
    };
  }, [candidates, ready, winnerId, spinning, startTime]);

  const isBusy = spinning;

  const status = phase === 'shaking' ? (ready ? 'Ждём ответ…' : 'Перемешиваем шары…')
    : phase === 'dropping' ? 'Шар выпадает…'
    : phase === 'done' ? 'Фильм выбран!'
    : count === 0 ? 'Пока пусто' : `В розыгрыше · ${count}`;

  return (
    <div className="lm-body">
      <div className="lm-inner">
        <div className="lm-heading">{heading}</div>
        <div role="group" aria-label="Из каких фильмов выбрать" className="lm-modes">
          <button type="button" disabled={isBusy} aria-pressed={mode === 'both'} onClick={() => onModeChange('both')}>Наши фильмы</button>
          <button type="button" disabled={isBusy} aria-pressed={mode === 'turn'} onClick={() => onModeChange('turn')}>По очереди</button>
        </div>
        <div className="lm-stage">
          <div className="lm-jar">
          <div aria-hidden className="marquee" data-lit={phase==='shaking'}>
            {Array.from({length:24},(_,i)=><i key={i} style={{transform:'rotate('+i*15+'deg)',animationDelay:i*38+'ms'}}/>)}
          </div>
          <div className="lm-jar-glass">
            <div className="lm-jar-shine" />

            {count === 0 && (
              <p className="absolute inset-0 z-10 flex items-center justify-center px-6 text-center text-sm font-semibold text-[#553752]">
                Пока пусто — добавьте фильмы в коллекцию 🎞️
              </p>
            )}

            <canvas
              onPointerDown={event => {
                if (spinning || !event.isPrimary) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                swipe.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
              }}
              onPointerMove={event => {
                const prev = swipe.current;
                if (!prev || spinning || !event.isPrimary) return;
                const dx = event.clientX - prev.x;
                const dy = event.clientY - prev.y;
                const rect = event.currentTarget.getBoundingClientRect();
                const x = prev.x - rect.left - rect.width / 2;
                const y = prev.y - rect.top - rect.height / 2;
                const arc = Math.hypot(x, y) < rect.width * 0.12
                  ? (Math.abs(dx) > Math.abs(dy) ? dx : dy)
                  : (x * dy - y * dx) / Math.hypot(x, y);
                const speed = arc / Math.max(6, event.timeStamp - prev.time);
                momentum.current = Math.max(-1.3, Math.min(1.3, momentum.current * 0.65 + speed * 0.62));
                swipe.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
                wakeCanvasRef.current();
              }}
              onLostPointerCapture={() => { swipe.current = null; }}
              onWheel={event => {
                if (spinning) return;
                momentum.current = Math.max(-1.2, Math.min(1.2, momentum.current + (event.deltaY || event.deltaX) / 160));
                wakeCanvasRef.current();
              }}
              ref={canvasRef} className="lm-jar-canvas" aria-label={`Шаров в автомате: ${count}`} />
          </div>
          </div>
        </div>

        <div className="lm-slot">
        <div className="lm-prize-frame">
          {phase === 'done' && <CelebrationBurst />}
          <AnimatePresence>
            {(phase === 'dropping' || phase === 'done') && (
              <motion.div
                key="capsule-landing"
                className="lm-capsule lm-capsule-landed"
                style={
                  {
                    '--top': `rgb(var(${CAPSULE_COLORS[chosenColorIndex % CAPSULE_COLORS.length]![0]}))`,
                    '--bottom': `rgb(var(${CAPSULE_COLORS[chosenColorIndex % CAPSULE_COLORS.length]![1]}))`,
                  } as React.CSSProperties
                }
                initial={{ y: -32, opacity: 0, scale: 0.8 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ duration: 0.32, delay: 0.24, ease: 'easeOut' }}
              >
                {[-1, 1].map(side => (
                  <motion.span key={side}
                    style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: side < 0 ? 'var(--top)' : 'var(--bottom)',
                      clipPath: side < 0 ? 'inset(0 0 49% 0)' : 'inset(50% 0 0 0)' }}
                    animate={phase === 'done' ? { x: side * 42, y: side * 14, rotate: side * 74, opacity: 0 } : { x: 0, rotate: 0, opacity: 1 }}
                    transition={{ duration: 0.36 }}>
                    {side < 0 && <span className="lm-capsule-shine" />}
                  </motion.span>
                ))}
                <motion.div className="absolute inset-y-0 left-[16%] w-[68%] overflow-hidden rounded-md"
                  animate={phase === 'done' ? { scale: 1.16, opacity: 1 } : { scale: 0, opacity: 0 }}
                  transition={{ duration: 0.48, delay: .08, ease:'easeOut' }}>
                  <PosterImage posterUrl={poster ?? null} eager title="Выбранный фильм" className="h-full w-full" />
                </motion.div>
              </motion.div>
            )}
            {phase !== 'dropping' && phase !== 'done' && (
              <motion.span key="hint" className="text-2xl opacity-75" exit={{ opacity: 0 }}>
                🎬
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        </div>
        <div className="lm-controls">
          <p role="status" className="lm-status">{errorMessage || status}</p>
          <button type="button" onClick={() => { onStart(); unlock(); navigator.vibrate?.(12); }} disabled={disabled || isBusy || !count} className="lm-button">
            {isBusy ? 'Выбираем…' : 'Выбрать фильм'}
          </button>
        </div>
      </div>

      <style jsx>{`
        .lm-body {
          container-type: size;
          position: relative;
          height: 100%;
          overflow: hidden;
          background: linear-gradient(var(--jar-edge), transparent 16%), radial-gradient(ellipse at 50% 46%, #ffbd83 0%, #be604b 56%, #793b32 100%);
          color: #ffefd5;
        }
        :global(html.dark) .lm-body {
          background: linear-gradient(var(--jar-edge), transparent 16%), radial-gradient(ellipse at 50% 46%, #965643, #50312b 60%, #291b19);
        }
        .lm-body::before {
          content: '';
          position: absolute;
          inset: 9px;
          border: 1px solid #ffc88d50;
          border-radius: 26px;
          pointer-events: none;
        }
        .lm-inner {
          position: relative;
          height: 100%;
          display: grid;
          grid-template-rows: auto auto minmax(0, 1fr) auto auto;
          justify-items: center;
          align-items: center;
          gap: clamp(6px, 1.65cqh, 20px);
          padding: clamp(18px, 3.8cqh, 44px) 20px;
        }
        .lm-heading, .lm-modes, .lm-controls {
          width: min(100%, 360px);
        }
        .lm-modes {
          display: flex;
          padding: 4px;
          border-radius: 28px;
          background: #54231fc9;
        }
        .lm-modes button {
          flex: 1;
          min-height: clamp(36px, 5.3cqh, 48px);
          font-size: 14px;
          font-weight: 700;
          border-radius: 24px;
          color: #ffecd9;
          transition: background-color 150ms, color 150ms;
        }
        .lm-modes button[aria-pressed=true] {
          background: #fff3da;
          color: #642d21;
        }
        .lm-stage {
          width: 100%;
          height: 100%;
          min-height: 0;
          container-type: size;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .lm-stage::before, .lm-stage::after {
          position: absolute;
          content: '✦';
          font-size: clamp(14px, 5cqw, 28px);
          color: #ffd58a;
          top: 8%;
          left: 3%;
        }
        .lm-stage::after {
          inset: auto 3% 12% auto;
          font-size: clamp(16px, 6cqw, 34px);
        }
        .lm-stage :global(.lm-jar) {
          width: min(95cqw, 96cqh);
          aspect-ratio: 1;
          position: relative;
          transform-origin: 50% 85%;
        }
        .lm-stage::before, .lm-stage::after { pointer-events: none; }
        .marquee {position:absolute;inset:0;pointer-events:none;z-index:2;border-radius:50%}
        .marquee i {position:absolute;inset:0;opacity:.5}
        .marquee i::before {content:'';position:absolute;left:49.15%;top:-.1%;width:1.7%;aspect-ratio:1;border-radius:50%;background:#fff7c0;box-shadow:0 0 4px #ff9400}
        .marquee[data-lit=true] i {animation:chase 912ms linear infinite}
        @keyframes chase {0%,12%{opacity:1}50%,100%{opacity:.13}}
        .lm-jar-glass {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          overflow: hidden;
          background: radial-gradient(circle at 35% 20%, #fff8f4, #ffe8cb 55%, #eaa979);
          border: clamp(4px, 1.4cqw, 8px) solid #ffe2aa;
          box-shadow: 0 0 0 3px #8a4c55, 0 0 0 5px #f4bc82, inset 0 0 22px #a94c2535;
        }
        .lm-jar-shine {
          position: absolute;
          z-index: 1;
          left: 18%;
          top: 7%;
          width: 30%;
          height: 14%;
          transform: rotate(-26deg);
          pointer-events: none;
          background: #ffffff94;
          border-radius: 50%;
        }
        .lm-jar-canvas {
          display: block;
          transform-origin: center;
          touch-action: none;
          width: 100%;
          height: 100%;
        }
        .lm-slot {
          position: relative;
          width: min(85%, 320px);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 18px;
        }
        .lm-slot::before, .lm-slot::after {
          content: '';
          flex: 1;
          height: 14px;
          background: radial-gradient(circle, #ffdb9c 2px, transparent 3px) center / 16px 14px;
        }
        .lm-prize-frame {
          position: relative;
          display: grid;
          place-items: center;
          width: clamp(82px, 15cqh, 130px);
          height: clamp(48px, 9.5cqh, 84px);
          border-radius: 24px;
          overflow: hidden;
          background: #45241e;
          border: 4px solid #e6af75;
          box-shadow: inset 0 4px 8px #321710, 0 2px 0 #fff2d426;
        }
        .lm-prize-frame :global(.lm-capsule) {
          position: absolute;
          height: 84%;
          aspect-ratio: 1;
          border-radius: 50%;

        }
        .lm-capsule-shine {
          position: absolute;
          left: 17%;
          top: 12%;
          width: 30%;
          height: 26%;
          border-radius: 50%;
          background: #ffffffaa;
        }
        .lm-controls {
          text-align: center;
        }
        .lm-button {
          width: 100%;
          height: clamp(44px, 7.5cqh, 66px);
          margin-bottom: 5px;
          border: 1px solid #ffe1a3;
          border-radius: 999px;
          font-family: var(--font-display);
          font-size: clamp(16px, 2.4cqh, 20px);
          font-weight: 800;
          color: #572e20;
          background-image: linear-gradient(165deg, #ffe2b4, #f4b855);
          box-shadow: 0 4px 0 #ad604b, inset 0 2px 0 #ffefd57a;
          transition: transform 120ms, filter 120ms;
        }
        .lm-button:active:not(:disabled) { transform: translateY(3px); }
        .lm-button:disabled { filter: saturate(0.7); }
        .lm-status {
          min-height: 20px;
          margin-bottom: clamp(5px, 1.5cqh, 14px);
          font-weight: 600;
          font-size: 14px;
          font-variant-numeric: tabular-nums;
        }
        @media (min-width: 768px) {
          .lm-body { border-radius: 32px; }
        }
        @container (max-height: 475px) and (min-aspect-ratio: 6/5) {
          .lm-inner {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            grid-template-rows: auto 1fr auto;
            padding: 16px 22px;
          }
          .lm-stage { grid-area: 1 / 1 / 3 / 2; }
          .lm-slot { grid-area: 3 / 1; }
          .lm-heading { grid-area: 1 / 2; }
          .lm-modes { grid-area: 2 / 2; }
          .lm-controls { grid-area: 3 / 2; }
        }
        @container (max-height: 420px) {
          .lm-heading { display: none; }
          .lm-inner { gap: 4px; padding-block: 14px; }
          .lm-slot { display: none; }
          .lm-inner { grid-template-rows: auto 1fr auto; }
          .lm-stage { grid-row: 2; }
          .lm-modes { grid-row: 1; }
          .lm-controls { grid-row: 3; }
        }
        @container (max-height: 420px) and (min-aspect-ratio: 6/5) {
          .lm-stage { grid-area: 1 / 1 / 4 / 2; }
          .lm-slot { display: flex; grid-area: 2 / 2; }
        }
      `}</style>
    </div>
  );
}
