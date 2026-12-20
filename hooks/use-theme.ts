'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'cmr:theme';
const CHANGE_EVENT = 'cmr:theme-changed';

export type Theme = 'light' | 'dark' | 'system';

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches));
  localStorage.setItem(STORAGE_KEY, theme);
}

/** Reads/writes the current theme, kept in sync across every component
 * instance via a custom event (same pattern as useActiveProfile — without
 * it, toggling in one place wouldn't be reflected elsewhere until a
 * navigation). The actual class-on-<html> application also happens via an
 * inline script in the document head (see layout.tsx) so there's no flash
 * of the wrong theme on first paint. */
export function useTheme() {
  const pathname = usePathname();
  const [theme, setThemeState] = useState<Theme>('system');

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    function syncBar() {
      const dark = document.documentElement.classList.contains('dark');
      if (meta) meta.content = pathname === '/home' ? (dark ? '#291b19' : '#793b32') : (dark ? '#1e1613' : '#fbf3ea');
    }
    syncBar();
    const observer = new MutationObserver(syncBar);
    observer.observe(document.documentElement, { attributes:true, attributeFilter:['class'] });
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function handleChange() {
      const saved = localStorage.getItem(STORAGE_KEY);
      const next = saved === 'light' || saved === 'dark' ? saved : 'system';
      setThemeState(next);
      document.documentElement.classList.toggle('dark', next === 'system' ? media.matches : next === 'dark');
    }
    handleChange();
    media.addEventListener('change', handleChange);
    window.addEventListener('storage', handleChange);
    window.addEventListener(CHANGE_EVENT, handleChange);
    return () => {
      media.removeEventListener('change', handleChange);
      window.removeEventListener('storage', handleChange);
      window.removeEventListener(CHANGE_EVENT, handleChange);
    };
  }, []);

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setThemeState(next);
  }, []);

  const toggle = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return { theme, setTheme, toggle };
}
