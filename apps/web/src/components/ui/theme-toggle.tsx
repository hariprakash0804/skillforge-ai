'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/shared/theme-provider';

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme, mounted } = useTheme();
  const isDark = !mounted || theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sf-border bg-sf-card text-sf-muted transition hover:border-sf-border-strong hover:bg-sf-elevated hover:text-sf-text active:scale-95 ${className}`}
    >
      <Sun
        className={`h-4 w-4 transition-all duration-200 ${
          isDark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100 text-amber-500'
        }`}
      />
      <Moon
        className={`absolute h-4 w-4 transition-all duration-200 ${
          isDark ? 'rotate-0 scale-100 opacity-100 text-[#A78BFA]' : '-rotate-90 scale-0 opacity-0'
        }`}
      />
    </button>
  );
}
