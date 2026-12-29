import { useQuery } from '@tanstack/react-query';
import { Menu, User as UserIcon, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet } from 'react-router';

import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { currentUserQuery } from '@/features/auth/queries';
import { notificationBadgeQuery } from '@/features/notifications/api';
import { useWorkspace } from '@/features/workspace/context';
import { WorkspaceSwitcher } from '@/features/workspace/WorkspaceSwitcher';
import { navigation } from '@/layouts/navigation';
import { applyDocumentTheme } from '@/lib/theme';

function NavList({
  notifBadge,
  onNavigate,
}: {
  notifBadge: number;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi utama" className="space-y-1">
      {navigation.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isActive
                ? 'bg-primary-soft text-primary'
                : 'text-muted hover:bg-canvas hover:text-text'
            }`
          }
        >
          <Icon size={18} aria-hidden />
          <span>{label}</span>
          {to === '/notifications' && notifBadge > 0 && (
            <span
              aria-label={`${notifBadge} notifikasi dan follow-up jatuh tempo`}
              className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-on-primary tabular-nums"
            >
              {notifBadge > 99 ? '99+' : notifBadge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand({ isDark }: { isDark: boolean }) {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 px-3 text-lg font-semibold text-text transition-opacity hover:opacity-85"
    >
      <img
        src={isDark ? '/brand/bizzlab-logo-white.png' : '/brand/bizzlab-logo.png'}
        alt="BizzLab CRM"
        width={26}
        height={26}
        className="h-6.5 w-6.5 shrink-0 object-contain"
      />
      <span className="font-display tracking-tight text-primary">BizzLab CRM</span>
    </Link>
  );
}

export function AppLayout() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const badge = useQuery(notificationBadgeQuery(active.id));
  const notifBadge = badge.data?.totalBadge ?? 0;
  const activeTheme = user?.theme ?? 'default';
  const isDark = activeTheme === 'dark';

  useEffect(() => {
    applyDocumentTheme(activeTheme);
  }, [activeTheme]);

  const drawer = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawer.current?.close();

  // Tutup drawer saat layar melebar, agar halaman tidak tetap terkunci.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const onChange = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      <aside className="bizzlab-sidebar fixed inset-y-0 left-0 hidden w-64 space-y-5 border-r border-border bg-surface p-4 lg:block print:hidden">
        <Brand isDark={isDark} />
        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-muted uppercase">
            Menu Utama
          </p>
          <NavList notifBadge={notifBadge} />
        </div>
      </aside>

      <dialog
        ref={drawer}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-64 space-y-5 border-r border-border bg-surface p-4 text-text backdrop:bg-text/40"
      >
        <div className="flex items-center justify-between">
          <Brand isDark={isDark} />
          <button type="button" aria-label="Tutup menu" onClick={closeDrawer}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-muted uppercase">
            Menu Utama
          </p>
          <NavList notifBadge={notifBadge} onNavigate={closeDrawer} />
        </div>
      </dialog>

      <header className="bizzlab-topbar sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-surface px-4 sm:px-6 print:hidden">
        <button
          type="button"
          aria-label="Buka menu"
          className="lg:hidden"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu size={22} aria-hidden />
        </button>
        <WorkspaceSwitcher />
        <Link
          to="/account"
          className="ml-auto inline-flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-text transition-colors hover:bg-canvas"
          title="Pengaturan Akun"
        >
          <UserIcon size={16} className="shrink-0 text-muted" aria-hidden />
          <span className="hidden max-w-44 truncate sm:inline">{user?.name}</span>
          {user && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                user.plan === 'pro'
                  ? 'bg-primary-soft text-primary'
                  : 'border border-border bg-canvas text-muted'
              }`}
            >
              {user.plan === 'pro' ? 'Pro' : 'Free'}
            </span>
          )}
        </Link>
        <LogoutButton />
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}