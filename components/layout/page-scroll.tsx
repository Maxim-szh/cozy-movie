import { cn } from '@/lib/utils';

/** The standard scrollable, padded page body used by every (main) route
 * except Movies. Movies needs a header that's never scrolled past, which
 * needs its own flex column (header + a `flex-1 app-scroll` body) rather
 * than this simple "the whole page scrolls" container — see that page for
 * details. Kept as one component so the padding/max-width values used to
 * live in the shared layout stay in exactly one place instead of being
 * copy-pasted into every page. */
export function PageScroll({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('app-scroll app-scroll-fill mx-auto max-w-5xl px-3 pt-3 pb-6 sm:px-6 sm:pt-6 md:pt-10 md:px-12 md:pb-10', className)}>{children}</div>;
}
