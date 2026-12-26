import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from './badge';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 border-b border-sf-border pb-5 sm:flex-row sm:items-end">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-sf-subtle">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span>/</span>}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-sf-text transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-sf-muted">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && (
          <Badge variant="accent" className="mb-2 uppercase">
            {eyebrow}
          </Badge>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-sf-text sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-sf-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
