import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    screens: {
      xs: '420px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      colors: {
        cream: 'rgb(var(--c-cream) / <alpha-value>)',
        'warm-white': 'rgb(var(--c-warm-white) / <alpha-value>)',
        blush: 'rgb(var(--c-blush) / <alpha-value>)',
        'dusty-rose': 'rgb(var(--c-dusty-rose) / <alpha-value>)',
        'muted-pink': 'rgb(var(--c-muted-pink) / <alpha-value>)',
        'soft-peach': 'rgb(var(--c-soft-peach) / <alpha-value>)',
        lavender: 'rgb(var(--c-lavender) / <alpha-value>)',
        cocoa: 'rgb(var(--c-cocoa) / <alpha-value>)',
        'cocoa-light': 'rgb(var(--c-cocoa-light) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        'accent-2': 'rgb(var(--c-accent-2) / <alpha-value>)',
        gold: 'rgb(var(--c-gold) / <alpha-value>)',
        mint: 'rgb(var(--c-mint) / <alpha-value>)',
        plum: 'rgb(var(--c-plum) / <alpha-value>)',
        sky: 'rgb(var(--c-sky) / <alpha-value>)',
      },
      backgroundImage: {
        'cozy-radial':
          'radial-gradient(120% 120% at 10% 0%, #FDE7DA 0%, #FBF3EA 45%, #f7d8b8 100%)',
        'sunset-gradient': 'linear-gradient(135deg, #c05f3e 0%, #a4452c 55%, #773828 100%)',
        'gold-gradient': 'linear-gradient(135deg, #F6D3B8 0%, #E8B84B 100%)',
        shimmer: 'linear-gradient(110deg, transparent 20%, rgba(255,255,255,0.6) 50%, transparent 80%)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'serif'],
        body: ['var(--font-body)', 'sans-serif'],
      },
      boxShadow: {
        sticker: '0 2px 0 rgba(74,52,46,0.15), 0 6px 14px rgba(74,52,46,0.10)',
        soft: '0 4px 20px rgba(74,52,46,0.08)',
        glow: '0 0 0 4px rgba(194,88,106,0.15), 0 10px 30px rgba(194,88,106,0.25)',
        'glow-gold': '0 0 0 4px rgba(232,184,75,0.18), 0 10px 30px rgba(232,184,75,0.3)',
      },
      borderRadius: {
        xl2: '1.5rem',
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-8px) rotate(-2deg)' },
        },
        floatySlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        popIn: {
          '0%': { transform: 'scale(0.8)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-3deg)' },
          '50%': { transform: 'rotate(3deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(194,88,106,0.35)' },
          '50%': { boxShadow: '0 0 0 12px rgba(194,88,106,0)' },
        },
        spinSlow: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        floaty: 'floaty 3s ease-in-out infinite',
        'floaty-slow': 'floatySlow 5s ease-in-out infinite',
        popIn: 'popIn 0.35s ease-out',
        wiggle: 'wiggle 1.8s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
        'glow-pulse': 'glowPulse 2.2s ease-out infinite',
        'spin-slow': 'spinSlow 12s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
