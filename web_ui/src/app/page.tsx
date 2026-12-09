'use client';

import Link from 'next/link';
import { useIdentity } from '@/lib/useIdentity';
import { Shield, Network, Bot, Settings } from 'lucide-react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader, Panel, TeamPageShell } from '@/components/ui-flow';

export default function HomePage() {
  const { identity, loading, error } = useIdentity();
  const router = useRouter();

  // No "home" for the enterprise product; route to role landing.
  useEffect(() => {
    if (loading) return;
    if (!identity) return;
    router.replace(identity.role === 'admin' ? '/admin' : '/team');
  }, [identity, loading, router]);

  return (
    <TeamPageShell
      header={
        <PageHeader
          eyebrow="OpenSRE"
          title="OpenSRE Config UI"
          subtitle="Manage team configuration (team mode) and org structure / tokens (admin mode)."
        />
      }
    >
      <Panel className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-700 dark:text-white">Session</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">
              {loading
                ? 'Checking token…'
                : identity
                  ? `Role: ${identity.role} • Auth: ${identity.auth_kind} • Org: ${identity.org_id ?? 'none'}`
                  : 'Not signed in'}
            </div>
          </div>
          <Link href="/settings" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold transition-colors bg-brand text-white hover:bg-brand-hover">
            <Settings className="w-4 h-4" />
            Token / Settings
          </Link>
        </div>

        {!loading && !identity && (
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Paste an <strong>admin token</strong> or <strong>team token</strong> in{' '}
            <Link className="underline" href="/settings">Settings</Link> to enable the correct pages.
            {error ? (
              <div className="mt-2 p-3 rounded-xl text-xs bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-500 text-rose-700 dark:text-rose-400">
                Error: {error}
              </div>
            ) : null}
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-white">
            <Bot className="w-4 h-4" /> Team mode
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            View effective config + lineage and manage team overrides.
          </p>
          <Link href="/team/agents" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold transition-colors bg-emerald-100 text-emerald-600 hover:bg-emerald-200/60 dark:bg-emerald-500/20 dark:text-emerald-300">
            Open Team Configuration
          </Link>
        </Panel>

        <Panel className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-white">
            <Shield className="w-4 h-4" /> Admin mode
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage org tree, tokens, and security policies.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/org-tree" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold transition-colors bg-emerald-100 text-emerald-600 hover:bg-emerald-200/60 dark:bg-emerald-500/20 dark:text-emerald-300">
              <Network className="w-4 h-4" /> Org Tree
            </Link>
            <Link href="/settings" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold transition-colors bg-emerald-100 text-emerald-600 hover:bg-emerald-200/60 dark:bg-emerald-500/20 dark:text-emerald-300">
              <Settings className="w-4 h-4" /> Settings
            </Link>
          </div>
        </Panel>

        <Panel className="p-5 space-y-3">
          <div className="text-sm font-semibold text-slate-700 dark:text-white">What should work</div>
          <ul className="text-sm text-slate-500 dark:text-slate-400 space-y-1 break-words">
            <li>- Team token: read/write via <code>/api/config/me/*</code></li>
            <li>- Admin token: org + tokens via <code>/api/v1/admin/*</code></li>
            <li>- No internet exposure: access via SSM tunnel only</li>
          </ul>
        </Panel>
      </div>
    </TeamPageShell>
  );
}
