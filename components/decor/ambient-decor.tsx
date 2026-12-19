import { HeartSticker, StarSticker, PopcornSticker, TicketSticker } from './stickers';

const LAYOUT = [
  { Icon: HeartSticker, top: '6%', left: '4%', size: 28, delay: '0s', anim: 'animate-floaty' },
  { Icon: StarSticker, top: '14%', left: '85%', size: 22, delay: '0.4s', anim: 'animate-floaty-slow' },
  { Icon: PopcornSticker, top: '70%', left: '90%', size: 40, delay: '0.8s', anim: 'animate-floaty' },
  { Icon: TicketSticker, top: '80%', left: '6%', size: 46, delay: '0.2s', anim: 'animate-floaty-slow' },
  { Icon: StarSticker, top: '40%', left: '2%', size: 16, delay: '1s', anim: 'animate-floaty' },
  { Icon: HeartSticker, top: '55%', left: '94%', size: 18, delay: '0.6s', anim: 'animate-floaty-slow' },
] as const;

/** Purely decorative, low-opacity floating stickers behind page content.
 * `aria-hidden` + `pointer-events-none` so it never interferes with
 * interaction or screen readers. */
export function AmbientDecor() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {LAYOUT.map(({ Icon, top, left, size, delay, anim }, i) => (
        <div
          key={i}
          className={`absolute opacity-[0.14] ${anim}`}
          style={{ top, left, width: size, height: size, animationDelay: delay }}
        >
          <Icon className="h-full w-full" />
        </div>
      ))}
    </div>
  );
}
