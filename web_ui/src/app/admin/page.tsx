'use client';

import Link from 'next/link';
import { RequireRole } from '@/components/RequireRole';
import { useIdentity } from '@/lib/useIdentity';
import { useOnboarding } from '@/lib/useOnboarding';
import { QuickStartWizard } from '@/components/onboarding/QuickStartWizard';
import {
    Network,
  Bot,
  Users,
  Activity,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle,
  XCircle,
  Settings,
  FileText,
  Key,
  BarChart3,
  Zap,
  Cloud,
  MessageSquare,
  Github,
  Code,
  RefreshCw,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { clsx } from 'clsx';
import { PageHeader, Panel, TeamPageShell, listRowHoverClass } from '@/components/ui-flow';

interface DurationPercentiles {
  p50: number;
  p95: number;
  p99: number;
}

interface TeamStats {
  team_node_id: string;
  team_name: string;
  total_runs: number;
  successful_runs: number;
  failed_runs: number;
  success_rate: number;
  last_run_at: string | null;
  avg_duration_seconds: number | null;
  duration_percentiles: DurationPercentiles | null;
  most_used_agent: string | null;
  trend: 'up' | 'down' | 'stable';
  runs_this_week: number;
  runs_prev_week: number;
}

interface OrgStats {
  totalTeams: number;
  activeTeams: number;
  totalRuns: number;
  successRate: number;
  avgDurationSeconds: number | null;
  durationPercentiles: DurationPercentiles | null;
  teams: TeamStats[];
}

interface ActivityItem {
  id: string;
  type: 'run' | 'config' | 'token' | 'template';
  description: string;
  timestamp: string;
  status: 'success' | 'failed' | 'pending' | 'info';
  teamName?: string;
}

interface PendingItems {
  remediations: number;
  configChanges: number;
  expiringTokens: number;
}

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  lastCheck: string;
}

interface IntegrationHealth {
  name: string;
  status: 'connected' | 'error' | 'not_configured';
  icon: any;
}

export default function AdminHomePage() {
  const { identity, error } = useIdentity();
  const [stats, setStats] = useState<OrgStats | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [pending, setPending] = useState<PendingItems>({ remediations: 0, configChanges: 0, expiringTokens: 0 });
  const [services, setServices] = useState<ServiceHealth[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationHealth[]>([]);

  // Admin users use localStorage-only onboarding (no team-scoped prefs API).
  const {
    shouldShowWelcome,
    markWelcomeSeen,
    markFirstAgentRunCompleted,
  } = useOnboarding({ localStorageOnly: true });
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);

  // Show welcome modal on first visit
  useEffect(() => {
    if (shouldShowWelcome) {
      setShowWelcomeModal(true);
    }
  }, [shouldShowWelcome]);

  useEffect(() => {
    if (!identity?.org_id) return;

    // Fetch org-wide stats
    fetch(`/api/admin/orgs/${identity.org_id}/stats`)
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setStats(data))
      .catch(err => console.error('Failed to load stats:', err));

    // Fetch recent activity
    fetch(`/api/admin/orgs/${identity.org_id}/activity?limit=10`)
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setActivities(data.activities || []))
      .catch(err => console.error('Failed to load activity:', err));

    // Fetch pending items
    fetch(`/api/admin/orgs/${identity.org_id}/pending`)
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setPending(data))
      .catch(err => console.error('Failed to load pending items:', err));

    // Fetch system health (services + integrations)
    fetch(`/api/admin/orgs/${identity.org_id}/health`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setServices(data.services || []);
          // Map integration icons
          const integrationsWithIcons = (data.integrations || []).map((int: any) => ({
            ...int,
            icon: getIntegrationIcon(int.name),
          }));
          setIntegrations(integrationsWithIcons);
        }
      })
      .catch(err => console.error('Failed to load health:', err));
  }, [identity?.org_id]);

  // Helper to map integration names to icons
  const getIntegrationIcon = (name: string) => {
    const iconMap: Record<string, any> = {
      slack: MessageSquare,
      openai: Zap,
      github: Github,
      kubernetes: Cloud,
      aws: Cloud,
      datadog: BarChart3,
      grafana: BarChart3,
      pagerduty: AlertCircle,
      coralogix: BarChart3,
    };
    return iconMap[name.toLowerCase()] || Settings;
  };

  const formatRelativeTime = (timestamp: string) => {
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diff = now - then;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const formatDuration = (seconds: number | null) => {
    if (seconds === null) return 'N/A';
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const getActivityIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'run':
        return <Bot className="w-4 h-4" />;
      case 'config':
        return <Settings className="w-4 h-4" />;
      case 'token':
        return <Key className="w-4 h-4" />;
      case 'template':
        return <FileText className="w-4 h-4" />;
    }
  };

  const getActivityStatusIcon = (status: ActivityItem['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-rose-500" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-amber-500" />;
      case 'info':
        return <Activity className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    }
  };

  const getServiceStatusBadge = (status: ServiceHealth['status']) => {
    switch (status) {
      case 'healthy':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            Healthy
          </span>
        );
      case 'degraded':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <AlertCircle className="w-3 h-3" />
            Degraded
          </span>
        );
      case 'down':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400">
            <XCircle className="w-3 h-3" />
            Down
          </span>
        );
    }
  };

  const getIntegrationStatusBadge = (status: IntegrationHealth['status']) => {
    switch (status) {
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            Connected
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400">
            <XCircle className="w-3 h-3" />
            Error
          </span>
        );
      case 'not_configured':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            <AlertCircle className="w-3 h-3" />
            Not Configured
          </span>
        );
    }
  };

  const totalPending = pending.remediations + pending.configChanges + pending.expiringTokens;

  const handleWelcomeRunAgent = () => {
    markWelcomeSeen();
    markFirstAgentRunCompleted();
    setShowWelcomeModal(false);
  };

  const handleWelcomeSkip = () => {
    markWelcomeSeen();
    setShowWelcomeModal(false);
  };

  const statCards = [
    { label: 'Total Teams', value: stats?.totalTeams || 0, Icon: Users },
    { label: 'Active Teams (7d)', value: stats?.activeTeams || 0, Icon: Activity },
    { label: 'Agent Runs (30d)', value: stats?.totalRuns || 0, Icon: Bot },
    { label: 'Success Rate', value: `${stats?.successRate || 0}%`, Icon: TrendingUp },
  ];

  const sectionTitle = 'text-lg font-semibold text-slate-700 dark:text-white';
  const panelHead = 'px-5 py-4 shadow-[inset_0_-1px_0_var(--apl-neutral-200)] dark:shadow-[inset_0_-1px_0_var(--apl-neutral-600)]';
  const linkCard =
    'block rounded-xl p-3 shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] hover:bg-slate-50 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] dark:hover:bg-slate-700 transition-colors';
  const countPill = 'px-2 py-0.5 rounded-full text-xs font-semibold';
  const th = 'px-5 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400';

  return (
    <RequireRole role="admin" fallbackHref="/">
      {/* Onboarding Modals */}
      {showWelcomeModal && (
        <QuickStartWizard
          onClose={() => setShowWelcomeModal(false)}
          onRunAgent={handleWelcomeRunAgent}
          onSkip={handleWelcomeSkip}
        />
      )}

      <TeamPageShell
        header={
          <PageHeader
            eyebrow="Admin"
            title="Admin Dashboard"
            subtitle="Monitor organization health and activity"
            actions={
              <div className="hidden md:block text-xs text-slate-500 dark:text-slate-400 text-right">
                <div>
                  Signed in as: <span className="font-semibold text-slate-700 dark:text-white">{identity?.auth_kind || 'unknown'}</span>
                </div>
                <div className="mt-1">
                  Organization: <span className="font-semibold text-slate-700 dark:text-white">{identity?.org_id || 'unknown'}</span>
                </div>
              </div>
            }
          />
        }
      >
        {error && (
          <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-4 dark:bg-rose-900/20 dark:border-rose-500 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* Organization Overview Stats */}
        <section>
          <h2 className={clsx(sectionTitle, 'mb-4')}>Organization Overview</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {statCards.map(({ label, value, Icon }) => (
              <Panel key={label} className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">{label}</div>
                    <div className="text-3xl font-semibold text-slate-700 dark:text-white mt-1">{value}</div>
                  </div>
                  <Icon className="w-8 h-8 text-slate-300 dark:text-slate-500 shrink-0" />
                </div>
              </Panel>
            ))}

            <Panel className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">MTTD (Agent Run Duration)</div>
                  {stats?.durationPercentiles ? (
                    <div>
                      <div className="text-3xl font-semibold text-slate-700 dark:text-white mt-1">
                        {stats.durationPercentiles.p50}s
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        P50 | P95: {stats.durationPercentiles.p95}s | P99: {stats.durationPercentiles.p99}s
                      </div>
                    </div>
                  ) : (
                    <div className="text-3xl font-semibold text-slate-300 dark:text-slate-500 mt-1">-</div>
                  )}
                </div>
                <Clock className="w-8 h-8 text-emerald-500 shrink-0" />
              </div>
            </Panel>
          </div>
        </section>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Activity Feed - Takes 2 columns */}
          <Panel className="lg:col-span-2 self-start">
            <div className={clsx(panelHead, 'flex items-center justify-between')}>
              <h2 className={sectionTitle}>Recent Activity</h2>
              <button className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white flex items-center gap-1">
                <RefreshCw className="w-3 h-3" />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {activities.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">No recent activity</div>
              )}
              {activities.map((activity) => (
                <div key={activity.id} className={clsx('p-4', listRowHoverClass)}>
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        {getActivityIcon(activity.type)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {getActivityStatusIcon(activity.status)}
                        <p className="text-sm text-slate-700 dark:text-white break-words min-w-0">{activity.description}</p>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-500 dark:text-slate-400">{formatRelativeTime(activity.timestamp)}</span>
                        {activity.teamName && (
                          <>
                            <span className="text-xs text-slate-400">•</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{activity.teamName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Right Column - Pending Items + Health Status */}
          <div className="space-y-6">
            {/* Pending Items */}
            <Panel>
              <div className={clsx(panelHead, 'flex items-center justify-between')}>
                <h2 className={sectionTitle}>Pending Items</h2>
                {totalPending > 0 && (
                  <span className={clsx(countPill, 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300')}>
                    {totalPending}
                  </span>
                )}
              </div>
              <div className="p-5 space-y-3">
                <Link href="/admin/agent-run" className={linkCard}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span className="text-sm font-semibold text-slate-700 dark:text-white">Remediations</span>
                    </div>
                    {pending.remediations > 0 && (
                      <span className={clsx(countPill, 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300')}>
                        {pending.remediations}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Awaiting approval</p>
                </Link>

                <Link href="/admin/org-tree" className={linkCard}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span className="text-sm font-semibold text-slate-700 dark:text-white">Config Changes</span>
                    </div>
                    {pending.configChanges > 0 && (
                      <span className={clsx(countPill, 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300')}>
                        {pending.configChanges}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Awaiting approval</p>
                </Link>

                <Link href="/admin/token-management" className={linkCard}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span className="text-sm font-semibold text-slate-700 dark:text-white">Expiring Tokens</span>
                    </div>
                    {pending.expiringTokens > 0 && (
                      <span className={clsx(countPill, 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400')}>
                        {pending.expiringTokens}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Expiring within 7 days</p>
                </Link>
              </div>
            </Panel>

            {/* System Health */}
            <Panel>
              <div className={panelHead}>
                <h2 className={sectionTitle}>System Health</h2>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Services</div>
                  <div className="space-y-2">
                    {services.map((service) => (
                      <div key={service.name} className="flex items-center justify-between gap-2">
                        <span className="text-sm text-slate-700 dark:text-slate-300">{service.name}</span>
                        {getServiceStatusBadge(service.status)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-700 pt-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Integrations</div>
                  <div className="space-y-2">
                    {integrations.map((integration) => {
                      const Icon = integration.icon;
                      return (
                        <div key={integration.name} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <span className="text-sm text-slate-700 dark:text-slate-300">{integration.name}</span>
                          </div>
                          {getIntegrationStatusBadge(integration.status)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </div>

        {/* Team Performance Breakdown */}
        {stats?.teams && stats.teams.length > 0 && (
          <section>
            <h2 className={clsx(sectionTitle, 'mb-4')}>Team Performance (Last 30 Days)</h2>
            <Panel>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-700/50">
                    <tr>
                      <th className={clsx(th, 'text-left')}>Team</th>
                      <th className={clsx(th, 'text-right')}>Total Runs</th>
                      <th className={clsx(th, 'text-center')}>Trend</th>
                      <th className={clsx(th, 'text-right')}>Success Rate</th>
                      <th className={clsx(th, 'text-right')}>MTTD</th>
                      <th className={clsx(th, 'text-left')}>Most Used Agent</th>
                      <th className={clsx(th, 'text-left')}>Last Run</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {stats.teams.map((team) => (
                      <tr key={team.team_node_id} className={listRowHoverClass}>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center mr-3">
                              <Users className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-slate-700 dark:text-white">{team.team_name}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{team.team_node_id}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          <div className="text-sm font-semibold text-slate-700 dark:text-white">{team.total_runs}</div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-center">
                          <div className="flex items-center justify-center gap-1">
                            {team.trend === 'up' && (
                              <span className="inline-flex items-center text-green-600 dark:text-green-400" title={`${team.runs_this_week} runs this week vs ${team.runs_prev_week} last week`}>
                                <TrendingUp className="w-4 h-4" />
                              </span>
                            )}
                            {team.trend === 'down' && (
                              <span className="inline-flex items-center text-rose-600 dark:text-rose-400" title={`${team.runs_this_week} runs this week vs ${team.runs_prev_week} last week`}>
                                <Activity className="w-4 h-4 rotate-180" />
                              </span>
                            )}
                            {team.trend === 'stable' && (
                              <span className="inline-flex items-center text-slate-500 dark:text-slate-400" title={`${team.runs_this_week} runs this week vs ${team.runs_prev_week} last week`}>
                                <Activity className="w-4 h-4" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            team.success_rate >= 90
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                              : team.success_rate >= 70
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                          }`}>
                            {team.success_rate}%
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          {team.duration_percentiles ? (
                            <div>
                              <div className="text-sm font-semibold text-slate-700 dark:text-white">
                                P50: {team.duration_percentiles.p50}s
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                P95: {team.duration_percentiles.p95}s | P99: {team.duration_percentiles.p99}s
                              </div>
                            </div>
                          ) : (
                            <div className="text-sm text-slate-700 dark:text-slate-300">
                              {formatDuration(team.avg_duration_seconds)}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-left">
                          {team.most_used_agent ? (
                            <div className="flex items-center gap-2">
                              <Bot className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                              <span className="text-sm text-slate-700 dark:text-slate-300">{team.most_used_agent}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-left">
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {team.last_run_at ? formatRelativeTime(team.last_run_at) : 'Never'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </section>
        )}

        {/* Quick Actions */}
        <section>
          <h2 className={clsx(sectionTitle, 'mb-4')}>Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { href: '/admin/org-tree', Icon: Users, title: 'Add New Team', desc: 'Create team in org tree' },
              { href: '/admin/token-management', Icon: Key, title: 'Issue Token', desc: 'Generate API token' },
              { href: '/admin/audit', Icon: FileText, title: 'View Audit Log', desc: 'Review admin actions' },
            ].map(({ href, Icon, title, desc }) => (
              <Link
                key={href}
                href={href}
                className="rounded-2xl p-5 bg-white shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] hover:bg-slate-50 dark:bg-slate-800 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] dark:hover:bg-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700 dark:text-white">{title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{desc}</div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </TeamPageShell>
    </RequireRole>
  );
}
