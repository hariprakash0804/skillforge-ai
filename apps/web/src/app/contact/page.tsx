'use client';

import { Github, Info, Mail, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(true);
  };

  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="cyan">Contact</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Get in touch with SkillForge AI.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            Questions about deployment, architecture, security reviews, or organization setup?
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="space-y-4 lg:col-span-5">
          {[
            {
              icon: Github,
              title: 'Repository & Issues',
              desc: 'Report bugs or inspect source code directly on GitHub.',
              href: 'https://github.com/hariprakash0804/skillforge-ai',
              label: 'Open GitHub repository',
              external: true,
            },
            {
              icon: MessageSquare,
              title: 'Documentation & Setup',
              desc: 'Find quickstart steps, API references, and security guides.',
              href: '/docs',
              label: 'View documentation',
              external: false,
            },
            {
              icon: Mail,
              title: 'Organization Support',
              desc: 'Manage workspace access or review live backend connectivity.',
              href: '/status',
              label: 'Check system status',
              external: false,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="sf-card p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-sf-text">{item.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-sf-muted">{item.desc}</p>
                {item.external ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-xs font-semibold text-[#A78BFA] hover:underline"
                  >
                    {item.label} →
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    className="mt-3 inline-block text-xs font-semibold text-[#A78BFA] hover:underline"
                  >
                    {item.label} →
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        <div className="sf-glass rounded-2xl border border-sf-border-strong p-7 sm:p-8 lg:col-span-7">
          <h2 className="text-xl font-bold text-sf-text">Send an inquiry</h2>
          <p className="mt-1 text-sm text-sf-muted">
            Fill out the form below to draft your message.
          </p>

          {notice && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Email delivery is not configured in this environment, so no message was transmitted.
                Please open an issue on the GitHub repository or configure production SMTP to enable
                contact submissions.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="contact-name">Full name</Label>
                <Input
                  id="contact-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                />
              </div>
              <div>
                <Label htmlFor="contact-email">Work email</Label>
                <Input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="contact-message">Message</Label>
              <Textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your team, deployment environment, or question..."
              />
            </div>
            <Button type="submit" size="lg" className="w-full sm:w-auto">
              Submit inquiry
            </Button>
          </form>
        </div>
      </section>
    </MarketingShell>
  );
}
