import { Github, Globe, Mail } from 'lucide-react';
import Link from 'next/link';
import { SkillForgeLogo } from '@/components/ui/logo';

const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Assessment Engine', href: '/features#assessments' },
      { label: 'AI Studio', href: '/features#ai-studio' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Changelog', href: '/changelog' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { label: 'For Hiring Teams', href: '/solutions#recruiters' },
      { label: 'Engineering Leaders', href: '/solutions#engineering' },
      { label: 'For Candidates', href: '/solutions#candidates' },
      { label: 'Organization Login', href: '/organization/login' },
      { label: 'Register Organization', href: '/organization/register' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Security & Trust', href: '/security' },
      { label: 'System Status', href: '/status' },
      { label: 'About SkillForge', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    title: 'Legal & Access',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Candidate Sign In', href: '/login' },
      { label: 'Candidate Sign Up', href: '/register' },
      { label: 'Password Recovery', href: '/forgot-password' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-sf-border bg-sf-secondary/70 text-sf-muted">
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 pb-14 md:grid-cols-2 lg:grid-cols-6 lg:gap-8 border-b border-sf-border">
          {/* Brand Anchor Column */}
          <div className="space-y-5 lg:col-span-2">
            <SkillForgeLogo subtitle="Technical Assessment Platform" />
            <p className="max-w-xs text-sm leading-relaxed text-sf-muted">
              Structured technical assessments, automated evaluation pipelines, and
              provider-independent AI assistance built for modern engineering teams.
            </p>
            <Link
              href="/status"
              className="inline-flex items-center gap-2 rounded-full border border-sf-border-strong bg-sf-card px-3 py-1.5 text-xs font-medium text-sf-text transition hover:border-emerald-500/40"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>View live system status</span>
            </Link>
          </div>

          {/* 4 Structured Sitemap Columns */}
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sf-text">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sf-muted transition-colors hover:text-sf-text"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-sf-subtle sm:flex-row">
          <p>&copy; {new Date().getFullYear()} SkillForge AI. Built with Next.js, NestJS &amp; PostgreSQL.</p>

          <div className="flex items-center gap-5">
            <Link
              href="/docs"
              aria-label="Documentation"
              className="inline-flex items-center gap-1.5 transition hover:text-sf-text"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Docs</span>
            </Link>
            <a
              href="https://github.com/hariprakash0804/skillforge-ai"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub repository"
              className="inline-flex items-center gap-1.5 transition hover:text-sf-text"
            >
              <Github className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
            <Link
              href="/contact"
              aria-label="Contact"
              className="inline-flex items-center gap-1.5 transition hover:text-sf-text"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Contact</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
