import type { HTMLAttributes } from 'react';

type BadgeVariant = 'default' | 'accent' | 'cyan' | 'success' | 'warning' | 'danger' | 'outline';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-sf-elevated text-sf-muted border border-sf-border',
  accent: 'bg-[#7C5CFF]/15 text-[#A78BFA] border border-[#7C5CFF]/30',
  cyan: 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30',
  success: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25',
  warning: 'bg-amber-500/15 text-amber-400 border border-amber-500/25',
  danger: 'bg-red-500/15 text-red-400 border border-red-500/25',
  outline: 'bg-transparent text-sf-muted border border-sf-border-strong',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'default', className = '', ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${BADGE_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}

const STATUS_MAP: Record<string, BadgeVariant> = {
  ACTIVE: 'success',
  PUBLISHED: 'success',
  COMPLETED: 'success',
  EVALUATED: 'success',
  PASSED: 'success',
  ACCEPTED: 'success',
  IN_PROGRESS: 'cyan',
  EVALUATING: 'cyan',
  DRAFT: 'default',
  PENDING: 'warning',
  QUEUED: 'warning',
  SUSPENDED: 'warning',
  EXPIRED: 'danger',
  FAILED: 'danger',
  REVOKED: 'danger',
  REJECTED: 'danger',
  ARCHIVED: 'outline',
};

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const variant = STATUS_MAP[status.toUpperCase()] ?? 'default';
  return (
    <Badge variant={variant} className={className}>
      {status.replace(/_/g, ' ')}
    </Badge>
  );
}
