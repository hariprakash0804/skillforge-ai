import { ArrowRight, Code2, ShieldCheck, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const PRINCIPLES = [
  {
    icon: Target,
    title: 'Signal over noise',
    desc: 'Structured rubrics, multi-format assessments, and immutable snapshots produce fair, repeatable technical evaluations.',
  },
  {
    icon: Sparkles,
    title: 'AI as an assistant, never the judge',
    desc: 'AI accelerates drafting and highlights insights while keeping hiring decisions and publication firmly under human control.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest security engineering',
    desc: 'Strict tenant isolation, Argon2id hashing, token rotation, and clear disclosure of optional infrastructure boundaries.',
  },
  {
    icon: Code2,
    title: 'Zero mandatory paid lock-in',
    desc: 'Local Ollama and deterministic mock providers keep core development and testing accessible without API costs.',
  },
];

export default function AboutPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="accent">About SkillForge AI</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Built to bring clarity, rigor, and calm to technical hiring.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-sf-muted sm:text-lg">
            SkillForge AI is a full-stack, multi-tenant technical assessment and interview platform
            engineered with Next.js 15, NestJS, Prisma, and PostgreSQL.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-5 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="sf-card p-6 sm:p-7">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-sf-text">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-sf-muted">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="sf-glass flex flex-col items-start justify-between gap-4 rounded-2xl border border-sf-border-strong p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-sf-text">Explore the platform directly</h2>
            <p className="mt-1 text-sm text-sf-muted">
              Register an organization workspace or review the technical documentation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/docs">
              <Button variant="secondary">Documentation</Button>
            </Link>
            <Link href="/organization/register">
              <Button>
                Get started
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
