'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: `/home`, label: 'Главная', path: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z' },
  { href: `/movies`, label: 'Фильмы', path: 'M3 7l17-4 1 4-17 4Zm1 4h17v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Zm3-5 3 3m3-4 3 3' },
  { href: `/history`, label: 'История', path: 'M3 5v5h5M3 10a9 9 0 1 1 2 8m7-11v5l3 2' },
  { href: `/stats`, label: 'Статистика', path: 'M5 19v-6m7 6V5m7 14V9' },
  { href: `/settings`, label: 'Настройки', path: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0' },
];

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" className="relative h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function SectionHeader({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const item = ITEMS.find(entry => entry.href === pathname);
  if (!item) return null;
  return (
    <header className="flex min-h-[68px] items-center justify-between gap-2 rounded-xl2 bg-sunset-gradient px-4 py-3 text-white shadow-glow">
      <h1 className="flex items-center gap-2 font-display text-xl font-extrabold sm:text-2xl">
        <Icon path={item.path} />{item.label}
      </h1>
      {children}
    </header>
  );
}

export function MainNav() {
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Разделы" className="cozy-nav relative row-start-2 z-40 md:hidden">
        <div className="relative grid h-[52px] grid-cols-5 items-center">
          <span aria-hidden className="cozy-marker" style={{ transform: `translateX(${Math.max(0, ITEMS.findIndex(i => i.href === pathname)) * 100}%)` }} />
          {ITEMS.map(item => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? 'page' : undefined}
              className="relative flex h-full flex-col items-center justify-center gap-0.5">
              <Icon path={item.path} />
              <span className="font-display text-[clamp(9px,2.7vw,12px)] font-bold">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* Desktop sidebar — bigger, roomier, this app is designed desktop-first */}
      <aside className="fixed left-0 top-0 hidden h-screen w-72 flex-col gap-3 border-r border-blush bg-warm-white/80 p-8 md:flex">
        <p className="shimmer-text mb-8 font-display text-2xl font-extrabold">🍿 Наше кино</p>
        {ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex items-center gap-4 overflow-hidden rounded-xl2 px-4 py-3.5 text-lg font-semibold transition-colors',
                active ? 'text-white' : 'text-cocoa-light/80 hover:bg-blush/50'
              )}
            >
              {active && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  className="absolute inset-0 bg-sunset-gradient shadow-glow"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                />
              )}
              <Icon path={item.path} />
              <span className="relative">{item.label}</span>
            </Link>
          );
        })}
      </aside>
    </>
  );
}
