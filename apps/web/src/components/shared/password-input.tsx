'use client';

import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useState, type InputHTMLAttributes } from 'react';

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  hasError?: boolean;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ hasError = false, className = '', ...props }, ref) {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={`w-full rounded-xl border bg-[var(--sf-input)] px-3.5 py-2.5 pr-11 text-sm text-sf-text placeholder:text-sf-subtle transition-all duration-150 focus:outline-none focus:ring-2 ${
            hasError
              ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20'
              : 'border-sf-border-strong focus:border-[#7C5CFF] focus:ring-[#7C5CFF]/25'
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-sf-subtle transition hover:text-sf-text focus:outline-none focus-visible:text-[#A78BFA]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  },
);
