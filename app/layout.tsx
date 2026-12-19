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
  themeColor: '#572e24',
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
    if (navigator.standalone) {
      function fitStandalone() {
        var root = document.documentElement;
        var portrait = matchMedia('(orientation: portrait)').matches;
        var full = portrait ? screen.height : screen.width;
        var gap = full - window.innerHeight;
        var phone = Math.min(screen.width, screen.height) < 600;
        if (phone && portrait && gap >= 0 && gap <= 100) {
          root.style.setProperty('--standalone-height', full + 'px');
        } else if (!portrait || !phone) {
          root.style.removeProperty('--standalone-height');
        }
      }
      fitStandalone();
      window.addEventListener('pageshow', fitStandalone);
      window.addEventListener('resize', fitStandalone);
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
