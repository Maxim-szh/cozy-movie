'use client';

import { useTheme } from '@/hooks/use-theme';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { AppDataProvider } from '@/hooks/app-data-context';
import { MainNav } from '@/components/layout/main-nav';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  useTheme();
  const positions = useRef(new Map<string, number>());
  const region = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const { memberId, loading } = useActiveProfile();

  const key = memberId + ':' + pathname;
  useLayoutEffect(() => {
    const root = region.current;
    const top = positions.current.get(key);
    if (!root || !top) return;
    const restore = () => {
      const area = root.querySelector<HTMLElement>('.app-scroll-fill, .app-scroll.relative');
      if (area && area.scrollHeight > area.clientHeight) {
        area.scrollTop = top;
        observer.disconnect();
      }
    };
    const observer = new MutationObserver(restore);
    observer.observe(root, { subtree: true, childList: true });
    restore();
    return () => observer.disconnect();
  }, [key, loading]);

  useEffect(() => {
    if (!loading && !memberId) {
      router.replace('/');
    }
  }, [loading, memberId, router]);

  if (loading || !memberId) {
    return <main className="flex min-h-screen items-center justify-center text-cocoa-light">Загружаем ваше кино 🍿</main>;
  }

  return (
    <AppDataProvider>
      <div className="grid h-full grid-rows-[minmax(0,1fr)_auto] md:block md:pl-72">
        <MainNav />
        {/* Each page now owns its own scrolling (see PageScroll) instead of
            this layout owning one shared scroll region for everyone. The
            movies page needs a header that's genuinely never scrolled
            past, and the only way to guarantee that with zero risk of
            overlap on any browser (including iOS home-screen PWAs, which
            have a history of mishandling both `position: sticky` in a
            custom scroll container AND naive `fixed` + measured-spacer
            combinations) is plain flexbox: a normal-flow header plus a
            `flex-1 overflow-y-auto` body below it. That only works if
            each page controls its own flex column, hence per-page scroll
            areas rather than one wrapping div here. */}
        <div ref={region} className="cozy-page row-start-1 h-full min-h-0 min-w-0" onScrollCapture={event => {
          const el = event.target;
          if (el instanceof HTMLElement && el.matches('.app-scroll-fill, .app-scroll.relative')) positions.current.set(key, el.scrollTop);
        }}>
          {children}
        </div>
      </div>
    </AppDataProvider>
  );
}
