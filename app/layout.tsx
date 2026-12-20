import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ServiceWorkerRegister } from '@/components/layout/service-worker-register';

export const metadata: Metadata = {
  title: 'Cozy Movie Roulette',
  description: 'Наше маленькое кино-приложение на двоих 🍿',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Наше кино',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#793b32',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  // Tells iOS (17.4+) to actually shrink the visible layout viewport when
  // the on-screen keyboard opens, instead of just overlaying it on top of
  // an unchanged-height page. Without this, an installed iOS PWA doesn't
  // resize at all for the keyboard — a fixed, full-height bottom sheet
  // (like the add-movie modal) keeps its layout as if the keyboard weren't
  // there, so the keyboard simply covers whatever happens to be near the
  // bottom of the screen. With it, 100dvh/100svh and fixed positioning all
  // recalculate against the keyboard-adjusted viewport automatically.
  interactiveWidget: 'resizes-content',
};

// Runs before React hydrates, so the correct theme class is on <html>
// before the first paint — otherwise there'd be a flash of light mode even
// when the person's saved preference (or OS setting) is dark.
const themeInitScript = `
(function () {
  try {
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
      var root = document.documentElement;
      var viewport = window.visualViewport;
      var frame = 0, early = 0, late = 0;
      function fit() {
        frame = 0;
        if (!document.body || document.hidden || (viewport && viewport.scale !== 1)) return;
        var active = document.activeElement;
        if (active && (active.matches('input, textarea') || active.isContentEditable)) return;
        var height = Math.round((viewport && viewport.height) || innerHeight);
        if (height <= 0) return;
        // Some standalone WebKit launches exclude exactly the status bar
        // even with viewport-fit=cover. Never expand an arbitrary short window.
        if (navigator.standalone && innerWidth < 600 && height > innerWidth) {
          var top = parseFloat(getComputedStyle(document.body).paddingTop);
          var full = Math.max(screen.width, screen.height);
          if (top > 0 && Math.abs(full - height - top) <= 1 &&
              Math.abs(Math.min(screen.width, screen.height) - innerWidth) <= 1 &&
              (Math.abs(innerHeight - height) <= 1 || Math.abs(innerHeight - full) <= 1)) {
            height = full;
          }
        }
        var value = height + 'px';
        if (root.style.getPropertyValue('--standalone-height') !== value) {
          root.style.setProperty('--standalone-height', value);
        }
        if (window.scrollY && (!viewport || !viewport.offsetTop)) window.scrollTo(0, 0);
      }
      function schedule() {
        if (!frame) frame = requestAnimationFrame(fit);
      }
      // Safe area and visual viewport can settle after the last resize event.
      function settle() {
        cancelAnimationFrame(frame);
        frame = 0;
        schedule();
        clearTimeout(early);
        clearTimeout(late);
        early = setTimeout(schedule, 150);
        late = setTimeout(schedule, 650);
      }
      document.addEventListener('DOMContentLoaded', settle);
      document.addEventListener('visibilitychange', settle);
      document.addEventListener('focusout', settle);
      window.addEventListener('pageshow', settle);
      window.addEventListener('orientationchange', settle);
      window.addEventListener('resize', schedule);
      if (viewport) {
        viewport.addEventListener('resize', schedule);
        viewport.addEventListener('scroll', schedule);
      }
      schedule();
    }
    var saved = localStorage.getItem('cmr:theme');
    var theme = saved === 'dark' || saved === 'light'
      ? saved
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (theme === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-body antialiased">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
