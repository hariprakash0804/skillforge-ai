'use client';

import Link from 'next/link';

interface SkillForgeLogoProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

export function SkillForgeLogo({
  href = '/',
  subtitle,
  compact = false,
  className = '',
}: SkillForgeLogoProps) {
  const content = (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C5CFF] via-[#6D4AFF] to-[#38BDF8] shadow-sf-glow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          <path
            d="M4.5 7.5L12 3L19.5 7.5V16.5L12 21L4.5 16.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            opacity="0.9"
          />
          <path
            d="M9 12.2L11.2 14.4L15.4 9.6"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold leading-tight tracking-tight text-sf-text">
            SkillForge <span className="bg-gradient-to-r from-[#8B6EFF] to-[#38BDF8] bg-clip-text text-transparent">AI</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium leading-tight text-sf-muted">{subtitle}</span>
          )}
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] rounded-lg">
      {content}
    </Link>
  );
}
