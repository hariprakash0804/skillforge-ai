/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#05070E',
          900: '#0B1020',
          800: '#121A2F',
          700: '#1B2742',
        },
        brand: {
          50: 'rgba(124, 92, 255, 0.12)',
          100: 'rgba(124, 92, 255, 0.2)',
          500: '#8B6EFF',
          600: '#7C5CFF',
          700: '#6D4AFF',
        },
        sf: {
          bg: 'var(--sf-bg)',
          secondary: 'var(--sf-bg-secondary)',
          card: 'var(--sf-card)',
          elevated: 'var(--sf-elevated)',
          accent: 'var(--sf-accent)',
          'accent-hover': 'var(--sf-accent-hover)',
          cyan: 'var(--sf-cyan)',
          success: 'var(--sf-success)',
          warning: 'var(--sf-warning)',
          danger: 'var(--sf-danger)',
          text: 'var(--sf-text)',
          muted: 'var(--sf-text-muted)',
          subtle: 'var(--sf-text-subtle)',
          border: 'var(--sf-border)',
          'border-strong': 'var(--sf-border-strong)',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"Fira Code"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
      boxShadow: {
        'sf-card': 'var(--sf-shadow-card)',
        'sf-elevated': 'var(--sf-shadow-elevated)',
        'sf-glow': '0 0 0 1px rgba(124, 92, 255, 0.28), 0 8px 32px -8px rgba(124, 92, 255, 0.35)',
        'sf-glow-sm': '0 0 20px -4px rgba(124, 92, 255, 0.45)',
        'sf-cyan-glow': '0 0 24px -6px rgba(56, 189, 248, 0.4)',
      },
      backgroundImage: {
        'sf-gradient': 'linear-gradient(135deg, #7C5CFF 0%, #38BDF8 100%)',
        'sf-gradient-violet': 'linear-gradient(135deg, #7C5CFF 0%, #5B3DF5 100%)',
        'sf-gradient-radial':
          'radial-gradient(60% 60% at 50% 0%, rgba(124, 92, 255, 0.22) 0%, rgba(56, 189, 248, 0.08) 45%, transparent 100%)',
      },
      keyframes: {
        'sf-aurora': {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)', opacity: '0.65' },
          '50%': { transform: 'translate3d(2%, -2%, 0) scale(1.06)', opacity: '0.9' },
        },
        'sf-shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'sf-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        'sf-aurora': 'sf-aurora 14s ease-in-out infinite',
        'sf-shimmer': 'sf-shimmer 2.2s linear infinite',
        'sf-float': 'sf-float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
