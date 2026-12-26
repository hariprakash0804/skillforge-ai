import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const TIERS = [
  {
    name: 'Self-Hosted / Local',
    badge: 'Free & Open Stack',
    price: '$0',
    subtitle: 'Run locally with Docker Compose, PostgreSQL, and zero mandatory API costs.',
    features: [
      'Full Next.js + NestJS + PostgreSQL stack',
      'Mock AI provider & local Ollama support',
      'Multi-tenant RBAC & audit logging',
      'Objective & short-answer grading engine',
      'Dual dark/light UI theme',
    ],
    cta: 'Read Setup Docs',
    href: '/docs',
    highlight: false,
  },
  {
    name: 'Organization Workspace',
    badge: 'Recommended Model',
    price: 'Custom',
    subtitle: 'Designed for hiring teams running structured technical assessment workflows.',
    features: [
      'Dedicated /organization/login & registration',
      'Team invitations & role management',
      'Immutable published assessment snapshots',
      'Google Gemini API integration (bring your key)',
      'Organization analytics & CSV exports',
    ],
    cta: 'Register Organization',
    href: '/organization/register',
    highlight: true,
  },
  {
    name: 'Enterprise Deployment',
    badge: 'Custom Infrastructure',
    price: 'Talk to us',
    subtitle: 'For organizations requiring isolated execution sandboxes and custom SLAs.',
    features: [
      'Dedicated Judge0 CE sandbox provisioning',
      'Production SMTP & transactional email setup',
      'Object storage & malware scanning integration',
      'Redis + BullMQ durable worker scaling',
      'Custom security & compliance reviews',
    ],
    cta: 'Contact Team',
    href: '/contact',
    highlight: false,
  },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="accent">Deployment &amp; Plans</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            No mandatory paid AI services. Deploy on your terms.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            SkillForge AI is built to run cleanly on free or local infrastructure first, with
            clear upgrade paths for dedicated cloud sandboxes and enterprise operations.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-start gap-2.5 rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-4 py-3 text-xs text-[#7DD3FC]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Online billing and subscription checkout are not enabled in this repository. Plans
            below outline deployment tiers and supported infrastructure configurations.
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-2xl border p-7 ${
                tier.highlight
                  ? 'sf-glass border-[#7C5CFF]/50 shadow-sf-glow'
                  : 'sf-card'
              }`}
            >
              <div>
                <Badge variant={tier.highlight ? 'accent' : 'default'}>{tier.badge}</Badge>
                <h2 className="mt-4 text-xl font-bold text-sf-text">{tier.name}</h2>
                <p className="mt-2 text-3xl font-bold tracking-tight text-sf-text">{tier.price}</p>
                <p className="mt-2 text-sm text-sf-muted">{tier.subtitle}</p>

                <ul className="mt-6 space-y-3 border-t border-sf-border pt-6 text-sm text-sf-text">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link href={tier.href} className="block">
                  <Button variant={tier.highlight ? 'primary' : 'secondary'} className="w-full">
                    {tier.cta}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
