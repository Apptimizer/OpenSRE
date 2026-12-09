'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RequireRole } from '@/components/RequireRole';
import { useIdentity } from '@/lib/useIdentity';
import { useOnboarding } from '@/lib/useOnboarding';
import { apiFetch } from '@/lib/apiClient';
import { QuickStartWizard } from '@/components/onboarding/QuickStartWizard';
import {
  buildEpisodeMap,
  pickThreadSummary,
  type ThreadEpisode,
} from '@/lib/pickThreadSummary';
import { formatRelativeTime } from '@/lib/formatRelativeTime';
import {
  BookOpen,
  Brain,
  GitPullRequest,
  RefreshCw,
  Upload,
  Wrench,
} from 'lucide-react';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useInvestigationLauncher } from '@/components/shell/InvestigationLauncherContext';
import { responseError } from '@/lib/responseError';
import { Button, ErrorState, PageHeader, Panel, StatCard, StatusDot, listRowHoverClass, TeamPageShell } from '@/components/ui-flow';
import { clsx } from 'clsx';
import type { ComponentProps } from 'react';

interface TeamStats {
  totalRuns: number;
  totalInvestigations: number;
  successRate: number;
  avgMttdSeconds: number | null;
  runsThisWeek: number;
  runsPrevWeek: number;
  trend: 'up' | 'down' | 'stable';
}

interface PendingItems {
  configChanges: number;
  knowledgeChanges: number;
}

interface AgentRun {
  id: string;
  correlationId: string;
  status: 'running' | 'completed' | 'failed' | 'timeout' | 'interrupted';
  triggerMessage?: string | null;
  outputJson?: Record<string, unknown> | null;
  errorMessage?: string | null;
  startedAt: string;
}

interface Conversation {
  correlationId: string;
  firstRun: AgentRun;
  latestRun: AgentRun;
  turnCount: number;
}

const RECENT_THREAD_LIMIT = 10;


function groupRunsIntoThreads(runs: AgentRun[]): Conversation[] {
  const groups = new Map<string, AgentRun[]>();
  for (const run of runs) {
    const key = run.correlationId || run.id;
    const arr = groups.get(key) ?? [];
    arr.push(run);
    groups.set(key, arr);
  }

  const threads: Conversation[] = [];
  for (const [correlationId, arr] of groups) {
    const sorted = [...arr].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    threads.push({
      correlationId,
      firstRun: sorted[0],
      latestRun: sorted[sorted.length - 1],
      turnCount: sorted.length,
    });
  }

  return threads.sort((a, b) => b.latestRun.startedAt.localeCompare(a.latestRun.startedAt));
}

function formatMttd(seconds: number | null | undefined): string {
  if (seconds == null) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (seconds < 3600) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  const hours = Math.floor(seconds / 3600);
  const remMins = Math.floor((seconds % 3600) / 60);
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}

function runStatusTone(
  status: AgentRun['status'],
): ComponentProps<typeof StatusDot>['tone'] {
  if (status === 'running') return 'live';
  if (status === 'failed') return 'danger';
  if (status === 'timeout' || status === 'interrupted') return 'warn';
  return 'idle';
}

function issueTypeClass(issueType?: string | null): string {
  if (!issueType) return 'text-slate-600';
  const key = issueType.toLowerCase();
  if (key.includes('auth') || key.includes('security')) return 'text-rose-700';
  if (key.includes('resource') || key.includes('oom')) return 'text-amber-700';
  if (key.includes('latency') || key.includes('performance')) return 'text-emerald-700';
  return 'text-slate-600';
}

export default function TeamDashboardPage() {
  const router = useRouter();
  const { identity } = useIdentity();
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [episodes, setEpisodes] = useState<ThreadEpisode[]>([]);
  const [pending, setPending] = useState<PendingItems>({ configChanges: 0, knowledgeChanges: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { registerOnComplete, open: openLauncher } = useInvestigationLauncher();

  const {
    shouldShowWelcome,
    markWelcomeSeen,
    markFirstAgentRunCompleted,
  } = useOnboarding();
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);

  useEffect(() => {
    if (shouldShowWelcome) {
      setShowWelcomeModal(true);
    }
  }, [shouldShowWelcome]);

  const refreshDashboard = useCallback(() => {
    // Stats and agent runs are the primary loads; their failure must not read as an empty workspace.
    const fail = (err: unknown) => setLoadError(err instanceof Error ? err.message : String(err));

    const statsLoad = fetch('/api/team/stats')
      .then(async res => { if (!res.ok) throw await responseError(res); return res.json(); })
      .then(data => {
        data && setStats(data);
      })
      .catch(err => { console.error('Failed to load stats:', err); fail(err); throw err; });

    fetch('/api/team/pending')
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setPending(data))
      .catch(err => console.error('Failed to load pending items:', err));

    const runsLoad = Promise.all([apiFetch('/api/team/agent-runs'), fetch('/api/memory/episodes')])
      .then(async ([runsRes, episodesRes]) => {
        if (!runsRes.ok) throw await responseError(runsRes);
        const data = await runsRes.json();
        if (Array.isArray(data)) setRuns(data);
        if (episodesRes.ok) {
          const epData = await episodesRes.json();
          setEpisodes(epData.episodes ?? []);
        }
      })
      .catch(err => { console.error('Failed to load investigation context:', err); fail(err); throw err; });

    Promise.all([statsLoad, runsLoad]).then(() => { setLoadError(null); setLoaded(true); }, () => {});
  }, []);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => {
    return registerOnComplete(refreshDashboard);
  }, [registerOnComplete, refreshDashboard]);

  const handleRefresh = () => {
    setRefreshing(true);
    refreshDashboard();
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const episodeMap = useMemo(() => buildEpisodeMap(episodes), [episodes]);

  const allThreads = useMemo(() => groupRunsIntoThreads(runs), [runs]);
  const recentThreads = useMemo(
    () => allThreads.slice(0, RECENT_THREAD_LIMIT),
    [allThreads],
  );

  // Live count: threads whose latest run is still running (same scope as loaded runs).
  const liveInvestigationCount = useMemo(
    () => allThreads.filter(t => t.latestRun.status === 'running').length,
    [allThreads],
  );

  // Footer breakdown uses all loaded agent runs (full /api/team/agent-runs payload).
  const runStatusCounts = useMemo(() => {
    let running = 0;
    let timeout = 0;
    let failed = 0;
    for (const run of runs) {
      if (run.status === 'running') running++;
      else if (run.status === 'timeout') timeout++;
      else if (run.status === 'failed') failed++;
    }
    return { running, timeout, failed };
  }, [runs]);

  const totalPending = pending.configChanges + pending.knowledgeChanges;
  const teamLabel = identity?.team_node_id || identity?.org_id || 'unknown';

  const handleWelcomeRunAgent = () => {
    markWelcomeSeen();
    markFirstAgentRunCompleted();
    setShowWelcomeModal(false);
    window.location.href = '/team/agent-runs';
  };

  const handleWelcomeSkip = () => {
    markWelcomeSeen();
    setShowWelcomeModal(false);
  };

  return (
    <RequireRole role="team" fallbackHref="/">
      {showWelcomeModal && (
        <QuickStartWizard
          onClose={() => setShowWelcomeModal(false)}
          onRunAgent={handleWelcomeRunAgent}
          onSkip={handleWelcomeSkip}
        />
      )}

      <TeamPageShell className="space-y-6">
        <PageHeader
          eyebrow="Workspace"
          title="Dashboard"
          subtitle="Monitor your AI agents and team activity"
          actions={
            <>
              {liveInvestigationCount > 0 && (
                <span className="inline-flex items-center gap-2 text-slate-500">
                  <span className="live-dot w-2 h-2 rounded-full" aria-hidden />
                  <span className="text-[13px] tabular-nums">
                    {liveInvestigationCount} live investigation
                    {liveInvestigationCount !== 1 ? 's' : ''}
                  </span>
                </span>
              )}
              <span className="text-xs text-slate-400">
                Team: <span className="text-slate-600 dark:text-slate-300">{teamLabel}</span>
              </span>
            </>
          }
        />

        {loadError && !loaded ? (
          <ErrorState title="Couldn't load the dashboard" message={loadError} onRetry={refreshDashboard} />
        ) : (
        <>
        {/* Ops pulse stats: In flight + 3 KPI cards, one equal-height row (2x2 on phone) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="In flight"
            value={liveInvestigationCount}
            tone={liveInvestigationCount > 0 ? 'success' : undefined}
            hint={`${runStatusCounts.running} running · ${runStatusCounts.timeout} timeout · ${runStatusCounts.failed} failed${(stats?.runsThisWeek ?? 0) > 0 ? ` · ${stats?.runsThisWeek} this week` : ''}`}
          />
          <StatCard label="Total investigations" value={stats?.totalInvestigations ?? stats?.totalRuns ?? 0} />
          <StatCard label="Run success" value={stats?.totalRuns ? `${stats.successRate}%` : '—'} />
          <StatCard label="Avg run MTTD" value={formatMttd(stats?.avgMttdSeconds)} />
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 lg:h-0 lg:min-h-full">
            <Panel className="flex flex-col max-h-[540px] lg:max-h-none lg:h-full">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h2 className="text-base font-bold text-slate-700 dark:text-white">Recent Activity</h2>
                <div className="flex items-center gap-3">
                {loadError && (
                  <span role="alert" className="text-xs text-rose-600 dark:text-rose-400">Refresh failed: {loadError}</span>
                )}
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="text-xs text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                </div>
              </div>
              <ul className="divide-y divide-slate-100 overflow-y-auto flex-1">
                {recentThreads.length === 0 && (
                  <li className="px-5 py-8 flex flex-col items-center gap-3 text-sm text-slate-500">
                    No recent investigations
                    <Button variant="soft" onClick={openLauncher}>Start investigation</Button>
                  </li>
                )}
                {recentThreads.map(thread => {
                  const ep = episodeMap.get(thread.correlationId);
                  const summary = pickThreadSummary(ep, thread.latestRun, thread.firstRun);
                  const status = thread.latestRun.status;

                  return (
                    <li key={thread.correlationId}>
                      <button
                        type="button"
                        onClick={() => router.push(`/team/agent-runs/${thread.latestRun.id}`)}
                        className={`w-full text-left px-5 py-4 ${listRowHoverClass}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-1.5">
                            <StatusDot tone={runStatusTone(status)} label={status} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5 text-xs text-slate-500">
                              {ep?.issue_type && (
                                <span className={`font-medium ${issueTypeClass(ep.issue_type)}`}>
                                  {ep.issue_type}
                                </span>
                              )}
                              {thread.turnCount > 1 && <span>{thread.turnCount} turns</span>}
                              <span className="tabular-nums">
                                {formatRelativeTime(thread.latestRun.startedAt)}
                              </span>
                            </div>
                            <p className="text-[14.5px] text-slate-900 leading-snug line-clamp-2">
                              {summary}
                            </p>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="px-5 py-3 border-t border-slate-100 shrink-0">
                <Link
                  href="/team/agent-runs"
                  className="text-[13px] text-emerald-600 font-semibold hover:underline"
                >
                  All investigations →
                </Link>
              </div>
            </Panel>
          </section>

          <div className="flex flex-col gap-4">
            <Panel>
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-700 dark:text-white">Pending Items</h2>
                {totalPending > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 tabular-nums">
                    {totalPending}
                  </span>
                )}
              </div>
              <div className="p-4 space-y-2">
                <Link
                  href="/team/pending-changes"
                  className="block p-3 rounded-xl border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GitPullRequest className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-medium text-slate-900">Config Changes</span>
                    </div>
                    <span className={clsx('text-sm font-semibold tabular-nums', pending.configChanges > 0 ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500')}>
                      {pending.configChanges}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Awaiting approval</p>
                </Link>

                <Link
                  href="/team/knowledge"
                  className="block p-3 rounded-xl border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-medium text-slate-900">Knowledge Changes</span>
                    </div>
                    <span className={clsx('text-sm font-semibold tabular-nums', pending.knowledgeChanges > 0 ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500')}>
                      {pending.knowledgeChanges}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Proposed changes</p>
                </Link>
              </div>
            </Panel>

            <Panel>
              <div className="px-4 py-3.5 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-700 dark:text-white">Quick Actions</h2>
              </div>
              <div className="p-4 space-y-2">
                <Link
                  href="/team/knowledge"
                  className="block p-3 rounded-xl border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50/50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 transition-colors">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">Upload Knowledge</div>
                      <div className="text-xs text-slate-500">Add documentation</div>
                    </div>
                  </div>
                </Link>

                <Link
                  href="/team/agents"
                  className="block p-3 rounded-xl border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50/50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 transition-colors">
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">Configure Agents</div>
                      <div className="text-xs text-slate-500">Edit agent topology</div>
                    </div>
                  </div>
                </Link>

                <Link
                  href="/team/memory"
                  className="block p-3 rounded-xl border border-slate-200/70 hover:border-emerald-300/70 hover:bg-emerald-50/30 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-emerald-100/50 text-emerald-700 group-hover:bg-emerald-100 transition-colors">
                      <Brain className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">Memory</div>
                      <div className="text-xs text-slate-500">Past investigations</div>
                    </div>
                  </div>
                </Link>
              </div>
            </Panel>
          </div>
        </div>
        </>
        )}
      </TeamPageShell>
    </RequireRole>
  );
}
