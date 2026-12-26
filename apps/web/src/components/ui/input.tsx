import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

const CONTROL_BASE =
  'w-full rounded-xl border border-sf-border-strong bg-[var(--sf-input)] px-3.5 py-2.5 text-sm text-sf-text placeholder:text-sf-subtle transition-all duration-150 focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25 disabled:cursor-not-allowed disabled:opacity-60';

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(function Input({ hasError = false, className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`${CONTROL_BASE} ${
        hasError ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20' : ''
      } ${className}`}
      {...props}
    />
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }
>(function Textarea({ hasError = false, className = '', ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={`${CONTROL_BASE} min-h-[96px] ${
        hasError ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20' : ''
      } ${className}`}
      {...props}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
>(function Select({ hasError = false, className = '', ...props }, ref) {
  return (
    <select
      ref={ref}
      className={`${CONTROL_BASE} ${
        hasError ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20' : ''
      } ${className}`}
      {...props}
    />
  );
});

export function Label({ className = '', ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={`mb-1.5 block text-sm font-medium text-sf-text ${className}`}
      {...props}
    />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-medium text-red-400">{message}</p>;
}
