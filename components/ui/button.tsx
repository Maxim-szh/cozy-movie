import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
  size?: 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-xl2 font-display font-semibold transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none hover:-translate-y-0.5',
          size === 'md' ? 'px-5 py-3 text-base' : 'px-7 py-4 text-lg',
          variant === 'primary' &&
            'bg-sunset-gradient text-white shadow-glow hover:shadow-lg hover:brightness-105',
          variant === 'gold' &&
            'bg-gold-gradient text-[#462939] shadow-glow-gold hover:brightness-105',
          variant === 'secondary' && 'bg-blush text-cocoa shadow-sticker hover:brightness-105',
          variant === 'ghost' && 'bg-transparent text-cocoa hover:bg-blush/50',
          variant === 'danger' && 'bg-cocoa text-warm-white hover:brightness-110',
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
