'use client';

// Re-exported from app-data-context so every page (and the root profile
// picker) imports from the same place, while the actual fetching/polling
// now happens once at the layout level — see hooks/app-data-context.tsx
// for why this stops the tab-switch flicker.
export { useAppData } from './app-data-context';
