'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SkillForgeLogo } from '@/components/ui/logo';
import { MotionPage, SF_EASE } from '@/components/ui/motion';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useAuth } from '@/features/auth/auth-context';

export interface ShellNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export interface ShellNavGroup {
  label: string;
  items: ShellNavItem[];
}

interface AppShellProps {
  portalLabel: string;
  groups: ShellNavGroup[];
  headerSlot?: ReactNode;
  sidebarTopSlot?: ReactNode;
  children: ReactNode;
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'SF').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppShell({
  portalLabel,
  groups,
  headerSlot,
  sidebarTopSlot,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (item: ShellNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const activeLabel =
    groups.flatMap((g) => g.items).find((item) => isActive(item))?.label ?? portalLabel;

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-16 shrink-0 items-center border-b border-sf-border ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <SkillForgeLogo compact={isCompact} subtitle={isCompact ? undefined : portalLabel} />
        {!isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse sidebar"
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-sf-subtle transition hover:bg-sf-elevated hover:text-sf-text lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {sidebarTopSlot && !isCompact && (
        <div className="border-b border-sf-border px-3 py-3">{sidebarTopSlot}</div>
      )}

      <nav
        aria-label={`${portalLabel} navigation`}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {groups.map((group) => (
          <div key={group.label}>
            {!isCompact && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-sf-subtle">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCompact ? item.label : undefined}
                    className={`group relative flex items-center rounded-xl text-sm font-medium transition-colors ${
                      isCompact ? 'h-10 w-10 mx-auto justify-center' : 'gap-2.5 px-2.5 py-2'
                    } ${
                      active
                        ? 'text-sf-text'
                        : 'text-sf-muted hover:bg-sf-elevated/80 hover:text-sf-text'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`sf-nav-active-${portalLabel}`}
                        transition={{ duration: 0.22, ease: SF_EASE }}
                        className="absolute inset-0 rounded-xl border border-[#7C5CFF]/30 bg-gradient-to-r from-[#7C5CFF]/20 to-[#38BDF8]/10 shadow-[0_0_20px_-8px_rgba(124,92,255,0.65)]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 shrink-0 ${
                        active ? 'text-[#A78BFA]' : 'text-sf-subtle group-hover:text-sf-text'
                      }`}
                    />
                    {!isCompact && <span className="relative z-10 truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-sf-border p-3">
        {isCompact ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sf-subtle transition hover:bg-sf-elevated hover:text-sf-text"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl border border-sf-border bg-sf-bg/60 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C5CFF] to-[#38BDF8] text-xs font-bold text-white">
              {getInitials(user?.name, user?.email)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-sf-text">
                {user?.name || user?.email || 'Account'}
              </p>
              <p className="truncate text-[10px] font-medium uppercase tracking-wide text-[#A78BFA]">
                {user?.role?.replace(/_/g, ' ') ?? 'Member'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-1.5 text-sf-subtle transition hover:bg-sf-elevated hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sf-bg text-sf-text">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 256 }}
        transition={{ duration: 0.22, ease: SF_EASE }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-sf-border bg-sf-secondary lg:block"
      >
        {renderNavContent(collapsed)}
      </motion.aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: SF_EASE }}
              className="fixed inset-y-0 left-0 z-50 w-64 border-r border-sf-border bg-sf-secondary shadow-sf-elevated lg:hidden"
            >
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 rounded-lg p-1.5 text-sf-subtle hover:bg-sf-elevated hover:text-sf-text"
              >
                <X className="h-4 w-4" />
              </button>
              {renderNavContent(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sf-glass-strong sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-sf-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sf-border bg-sf-card text-sf-muted hover:text-sf-text lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
              <span className="truncate font-medium text-sf-subtle">{portalLabel}</span>
              <span className="text-sf-border-strong">/</span>
              <span className="truncate font-semibold text-sf-text">{activeLabel}</span>
            </div>

            {headerSlot && <div className="min-w-0">{headerSlot}</div>}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push(
                  user?.role === 'CANDIDATE' ? '/candidate/dashboard' : '/organizations',
                )
              }
              aria-label="Quick switch workspace"
              className="hidden h-9 items-center gap-2 rounded-lg border border-sf-border bg-sf-card px-3 text-xs text-sf-subtle transition hover:border-sf-border-strong hover:text-sf-text md:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{user?.role === 'CANDIDATE' ? 'Dashboard' : 'Workspaces'}</span>
            </button>

            <ThemeToggle />

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sf-border bg-sf-card text-sf-muted transition hover:border-sf-border-strong hover:bg-sf-elevated hover:text-sf-text"
              >
                <Bell className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className="sf-glass-strong absolute right-0 mt-2 w-64 rounded-xl border border-sf-border-strong p-4 shadow-sf-elevated"
                  >
                    <p className="text-xs font-semibold text-sf-text">Notifications</p>
                    <p className="mt-1.5 text-xs text-sf-muted">
                      You&apos;re all caught up. Real-time notifications are not yet enabled in this
                      environment.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-sf-border bg-sf-card px-2.5 text-xs font-medium text-sf-text transition hover:border-sf-border-strong hover:bg-sf-elevated"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#7C5CFF] to-[#38BDF8] text-[10px] font-bold text-white">
                  {getInitials(user?.name, user?.email)}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {user?.name || user?.email}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-sf-subtle" />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className="sf-glass-strong absolute right-0 mt-2 w-56 rounded-xl border border-sf-border-strong p-1.5 shadow-sf-elevated"
                  >
                    <div className="border-b border-sf-border px-3 py-2">
                      <p className="truncate text-xs font-semibold text-sf-text">
                        {user?.name || 'User'}
                      </p>
                      <p className="truncate text-[11px] text-sf-muted">{user?.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {user?.role === 'SUPER_ADMIN' && (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-sf-muted hover:bg-sf-elevated hover:text-sf-text"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
                          Super Admin
                        </Link>
                      )}
                      <Link
                        href="/candidate/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-sf-muted hover:bg-sf-elevated hover:text-sf-text"
                      >
                        <User className="h-3.5 w-3.5" />
                        Profile
                      </Link>
                      <Link
                        href="/organizations"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-sf-muted hover:bg-sf-elevated hover:text-sf-text"
                      >
                        <Menu className="h-3.5 w-3.5" />
                        Organizations
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-400 hover:bg-red-500/10"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <MotionPage>{children}</MotionPage>
        </main>
      </div>
    </div>
  );
}
