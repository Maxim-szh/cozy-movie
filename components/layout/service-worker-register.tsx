'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const registration = navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    const check = () => {
      if (!document.hidden) void registration.then(sw => sw.update()).catch(() => {});
    };
    void registration.catch(() => {});
    window.addEventListener('pageshow', check);
    return () => window.removeEventListener('pageshow', check);
  }, []);
  return null;
}
