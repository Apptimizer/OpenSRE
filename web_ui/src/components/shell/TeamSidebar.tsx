'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShieldCheck,
  BookOpen,
  ScrollText,
  Brain,
  GitPullRequest,
  Bot,
  Server,
  LayoutDashboard,
  ListChecks,
  ChevronLeft,
  Network,
  Cog,
  Key,
  KeyRound,
  Lock,
  Wrench,
  SlidersHorizontal,
  LayoutTemplate,
  type LucideIcon,
} from 'lucide-react';
import { clsx } from 'clsx';
import { AccountMenu } from '@/components/AccountMenu';

type NavItem = { name: string; href: string; icon: LucideIcon };

export const teamNavigation: NavItem[] = [
  { name: 'Dashboard', href: '/team', icon: LayoutDashboard },
  { name: 'Investigations', href: '/team/agent-runs', icon: ListChecks },
  { name: 'Agent Topology', href: '/team/agents', icon: Bot },
  { name: 'Tools & MCPs', href: '/team/tools', icon: Server },
  { name: 'Knowledge Base', href: '/team/knowledge', icon: BookOpen },
  { name: 'Team Context', href: '/team/context', icon: ScrollText },
  { name: 'Memory', href: '/team/memory', icon: Brain },
  { name: 'Proposed Changes', href: '/team/pending-changes', icon: GitPullRequest },
  { name: 'Settings', href: '/settings', icon: ShieldCheck },
];

export const adminNavigation: NavItem[] = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Org Tree', href: '/admin/org-tree', icon: Network },
  { name: 'Org Configurations', href: '/admin/config', icon: Cog },
  { name: 'Defaults', href: '/admin/defaults', icon: SlidersHorizontal },
  { name: 'Templates', href: '/admin/templates', icon: LayoutTemplate },
  { name: 'Proposed Changes', href: '/admin/pending-changes', icon: GitPullRequest },
  { name: 'Remediations', href: '/admin/remediations', icon: Wrench },
  { name: 'Token Management', href: '/admin/token-management', icon: Key },
  { name: 'Security Policies', href: '/admin/security-policies', icon: Lock },
  { name: 'SSO', href: '/admin/sso', icon: KeyRound },
  { name: 'Audit Log', href: '/admin/audit', icon: ScrollText },
  { name: 'Settings', href: '/settings', icon: ShieldCheck },
];

function isNavActive(pathname: string, href: string): boolean {
  if (href === '/team' || href === '/admin') {
    return pathname === href || pathname === href + '/';
  }
  return pathname === href || pathname.startsWith(href + '/');
}

type Props = {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  nav?: NavItem[];
  label?: string;
};

export function TeamSidebar({ collapsed: desktopCollapsed, onToggle, mobileOpen = false, onMobileClose, nav = teamNavigation, label = 'workspace' }: Props) {
  const pathname = usePathname();
  // The phone drawer always shows labels; the icon rail is a desktop-only mode.
  const collapsed = desktopCollapsed && !mobileOpen;
  const width = desktopCollapsed ? 64 : 230;

  return (
    <>
    {mobileOpen && (
      <div className="fixed inset-0 z-40 bg-slate-900/30 md:hidden" onClick={onMobileClose} aria-hidden="true" />
    )}
    <aside
      className={clsx(
        'fixed inset-y-0 left-0 z-50 w-[260px] shrink-0 bg-white px-3 py-6 pb-28 shadow-[inset_-1px_0_0_var(--apl-neutral-300)] transition-[width,transform] duration-200 ease-[var(--apl-ease)] dark:bg-background dark:shadow-[inset_-1px_0_0_var(--apl-neutral-600)]',
        'md:sticky md:top-[57px] md:z-auto md:h-[calc(100dvh-57px)] md:w-[var(--sb-w)] md:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-[var(--apl-shadow-modal)]' : '-translate-x-full',
      )}
      style={{ '--sb-w': `${width}px` } as CSSProperties}
    >
      <div className="mb-6 flex items-center justify-between px-3">
        {!collapsed && (
          <span className="text-xs font-bold uppercase tracking-[0.06em] text-slate-400">
            {label}
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          className={clsx(
            'rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white',
            collapsed && 'mx-auto',
          )}
          aria-label="Toggle sidebar"
          hidden={mobileOpen}
        >
          <ChevronLeft
            className={clsx(
              'h-3.5 w-3.5 transition-transform',
              collapsed && 'rotate-180',
            )}
          />
        </button>
      </div>

      <nav className="max-h-[calc(100%-3.5rem)] space-y-1 overflow-y-auto px-1">
        {nav.map((item) => {
          const isActive = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              title={collapsed ? item.name : undefined}
              className={clsx(
                'relative flex h-10 items-center gap-3 rounded-lg px-3 text-left transition-colors duration-[120ms]',
                isActive
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white',
                collapsed && 'justify-center px-2',
              )}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && (
                <span className={clsx('truncate text-sm', isActive ? 'font-semibold' : 'font-medium')}>{item.name}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="absolute bottom-4 left-3 right-3">
        <div className="rounded-2xl bg-slate-50 p-2 shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] dark:bg-slate-700 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]">
          <AccountMenu />
        </div>
      </div>
    </aside>
    </>
  );
}
