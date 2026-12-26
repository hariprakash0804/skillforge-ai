'use client';

import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-br from-[#7C5CFF] to-[#5B3DF5] text-white shadow-[0_1px_0_0_rgba(255,255,255,0.16)_inset,0_8px_20px_-8px_rgba(124,92,255,0.65)] hover:brightness-110 active:translate-y-[1px]',
  accent:
    'bg-gradient-to-r from-[#7C5CFF] to-[#38BDF8] text-white shadow-sf-glow-sm hover:brightness-110 active:translate-y-[1px]',
  secondary:
    'bg-sf-elevated text-sf-text border border-sf-border hover:border-sf-border-strong hover:brightness-105',
  outline:
    'bg-transparent text-sf-text border border-sf-border-strong hover:bg-sf-elevated',
  ghost:
    'bg-transparent text-sf-muted hover:text-sf-text hover:bg-sf-elevated',
  danger:
    'bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-9 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  icon: 'h-9 w-9 rounded-lg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    className = '',
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});
