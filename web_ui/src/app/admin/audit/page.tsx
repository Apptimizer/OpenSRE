'use client';

import { useEffect, useState, useCallback } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { 
  Activity, 
  RefreshCcw,
  Download,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  Key,
  Settings,
  Bot,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  Hash
} from 'lucide-react';
import { clsx } from 'clsx';
import { responseError } from '@/lib/responseError';
import { PageHeader, Panel, TeamPageShell, Button, Chip, EmptyState, ErrorState, Skeleton, listRowHoverClass } from '@/components/ui-flow';

// Types
interface AuditEvent {
  id: string;
  source: 'token' | 'config' | 'agent';
  event_type: string;
  timestamp: string;
  actor: string | null;
  team_node_id: string | null;
  team_name: string | null;
  summary: string;
  details: Record<string, any>;
  correlation_id: string | null;
}

interface AuditResponse {
  events: AuditEvent[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

interface TeamOption {
  node_id: string;
  name: string;
}

// Source badge colors
const sourceColors: Record<string, { bg: string; text: string; icon: any }> = {
  token: { bg: 'bg-slate-100 dark:bg-slate-700', text: 'text-slate-600 dark:text-slate-300', icon: Key },
  config: { bg: 'bg-slate-100 dark:bg-slate-700', text: 'text-slate-600 dark:text-slate-300', icon: Settings },
  agent: { bg: 'bg-slate-100 dark:bg-slate-700', text: 'text-slate-600 dark:text-slate-300', icon: Bot },
};

// Event type icons
const eventTypeIcons: Record<string, { icon: any; color: string }> = {
  issued: { icon: CheckCircle, color: 'text-green-500' },
  revoked: { icon: XCircle, color: 'text-rose-500' },
  expired: { icon: Clock, color: 'text-amber-500' },
  permission_denied: { icon: AlertTriangle, color: 'text-rose-500' },
  config_updated: { icon: Settings, color: 'text-emerald-500' },
  agent_completed: { icon: CheckCircle, color: 'text-green-500' },
  agent_failed: { icon: XCircle, color: 'text-rose-500' },
  agent_timeout: { icon: Clock, color: 'text-amber-500' },
  agent_running: { icon: Activity, color: 'text-emerald-500' },
};

export default function AuditPage() {
  const { identity, loading: identityLoading } = useIdentity();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  
  // Filters
  const [sources, setSources] = useState<string[]>(['token', 'config', 'agent']);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeRange, setTimeRange] = useState('24h');
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);
  
  // Team options
  const [teams, setTeams] = useState<TeamOption[]>([]);
  
  const orgId = identity?.org_id || defaultOrgId();
  const isAdmin = identity?.role === 'admin';

  // Load teams for filter dropdown
  useEffect(() => {
    if (!isAdmin) return;
    apiFetch(`/api/admin/orgs/${orgId}/nodes`)
      .then(res => res.json())
      .then(data => {
        const teamNodes = (data || [])
          .filter((n: any) => n.node_type === 'team')
          .map((n: any) => ({ node_id: n.node_id, name: n.name || n.node_id }));
        setTeams(teamNodes);
      })
      .catch(() => {});
  }, [orgId, isAdmin]);

  // Calculate time range
  const getTimeRange = () => {
    const now = new Date();
    let since: Date | null = null;
    switch (timeRange) {
      case '1h': since = new Date(now.getTime() - 60 * 60 * 1000); break;
      case '24h': since = new Date(now.getTime() - 24 * 60 * 60 * 1000); break;
      case '7d': since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); break;
      case '30d': since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
      default: since = null;
    }
    return since;
  };

  // Load audit events
  const loadEvents = useCallback(async (resetOffset = false) => {
    if (!isAdmin) return;
    setLoading(true);
    
    const params = new URLSearchParams();
    if (sources.length > 0 && sources.length < 3) {
      params.set('sources', sources.join(','));
    }
    if (selectedTeam) params.set('team_node_id', selectedTeam);
    if (searchQuery) params.set('search', searchQuery);
    
    const since = getTimeRange();
    if (since) params.set('since', since.toISOString());
    
    const currentOffset = resetOffset ? 0 : offset;
    params.set('limit', String(limit));
    params.set('offset', String(currentOffset));
    
    setLoadError(null);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/audit?${params}`);
      if (!res.ok) throw await responseError(res);
      const data: AuditResponse = await res.json();
      setEvents(data.events);
      setTotal(data.total);
      if (resetOffset) setOffset(0);
    } catch (e) {
      console.error('Failed to load audit events', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, isAdmin, sources, selectedTeam, searchQuery, timeRange, limit, offset]);

  // Load on filter changes
  // isAdmin/orgId included: identity loads after first render, and loadEvents bails until it does.
  useEffect(() => {
    loadEvents(true);
  }, [isAdmin, orgId, sources, selectedTeam, searchQuery, timeRange, limit]);

  // Load on pagination
  useEffect(() => {
    if (offset > 0) loadEvents(false);
  }, [offset]);

  // Export CSV
  const exportCSV = async () => {
    const params = new URLSearchParams();
    if (sources.length > 0 && sources.length < 3) {
      params.set('sources', sources.join(','));
    }
    if (selectedTeam) params.set('team_node_id', selectedTeam);
    if (searchQuery) params.set('search', searchQuery);
    const since = getTimeRange();
    if (since) params.set('since', since.toISOString());
    
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/audit/export?${params}`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_export_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error('Failed to export', e);
      alert('Failed to export audit log');
    }
  };

  // Toggle source filter
  const toggleSource = (source: string) => {
    if (sources.includes(source)) {
      if (sources.length > 1) {
        setSources(sources.filter(s => s !== source));
      }
    } else {
      setSources([...sources, source]);
    }
  };

  // Format timestamp
  const formatTime = (ts: string) => {
    const d = new Date(ts);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const field =
    'h-10 px-3 text-sm rounded-xl bg-white text-slate-700 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] dark:bg-slate-800 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] focus:outline-none';

  const pageHeader = (
    <PageHeader
      eyebrow="Organization"
      title="Audit Log"
      subtitle="View all activity across tokens, configuration, and agent runs"
      actions={
        isAdmin ? (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button onClick={() => loadEvents(true)} disabled={loading}>
              <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="soft" onClick={exportCSV}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        ) : undefined
      }
    />
  );

  if (!isAdmin) {
    return (
      <TeamPageShell header={pageHeader}>
        <EmptyState title="Admin access required" />
      </TeamPageShell>
    );
  }

  return (
    <TeamPageShell header={pageHeader}>
      {/* Filters */}
      <Panel className="p-4 !overflow-visible">
        <div className="flex flex-wrap items-center gap-3">
          {/* Source filters */}
          <div className="relative w-full md:w-auto">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 shrink-0 text-slate-400" />
            <span className="text-sm text-slate-500 dark:text-slate-400 mr-1 max-md:sr-only">Sources:</span>
            {Object.entries(sourceColors).map(([source, style]) => (
              <Chip
                key={source}
                active={sources.includes(source)}
                onClick={() => toggleSource(source)}
                className="inline-flex items-center gap-1.5"
              >
                <style.icon className="w-3 h-3" />
                {source.charAt(0).toUpperCase() + source.slice(1)}
              </Chip>
            ))}
          </div>
          </div>

          {/* Team filter */}
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className={clsx(field, 'max-w-full')}
          >
            <option value="">All Teams</option>
            {teams.map(t => (
              <option key={t.node_id} value={t.node_id}>{t.name}</option>
            ))}
          </select>

          {/* Time range */}
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className={field}
          >
            <option value="1h">Last hour</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="all">All time</option>
          </select>

          {/* Search */}
          <div className="flex-1 relative min-w-0 basis-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search events..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={clsx(field, 'w-full pl-9 pr-4 placeholder-slate-400')}
            />
          </div>
        </div>
      </Panel>

      {/* Results count */}
      {!(loadError && events.length === 0) && (
      <div className="text-sm text-slate-500 dark:text-slate-400 -mt-4">
        Showing {events.length} of {total} events
        {loadError && events.length > 0 && (
          <span role="alert" className="ml-3 text-rose-600 dark:text-rose-400">Refresh failed: {loadError}</span>
        )}
      </div>
      )}

      {/* Event list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : loadError && events.length === 0 ? (
        <ErrorState title="Couldn't load the audit log" message={loadError} onRetry={() => loadEvents(true)} />
      ) : events.length === 0 ? (
        <EmptyState title="No events found" description="Try adjusting your filters" />
      ) : (
      <Panel>
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {events.map((event) => {
              const sourceStyle = sourceColors[event.source] || sourceColors.token;
              const eventIcon = eventTypeIcons[event.event_type] || { icon: Activity, color: 'text-slate-400' };
              const isExpanded = expandedEvent === event.id;

              return (
                <div key={event.id} className={listRowHoverClass}>
                  <button
                    onClick={() => setExpandedEvent(isExpanded ? null : event.id)}
                    className="w-full flex items-start gap-4 p-4 text-left"
                  >
                    {/* Icon */}
                    <div className={`flex-shrink-0 mt-0.5 ${eventIcon.color}`}>
                      <eventIcon.icon className="w-5 h-5" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Source badge */}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full ${sourceStyle.bg} ${sourceStyle.text}`}>
                          <sourceStyle.icon className="w-3 h-3" />
                          {event.source}
                        </span>

                        {/* Summary */}
                        <span className="font-semibold text-slate-700 dark:text-white text-sm break-words min-w-0">
                          {event.summary}
                        </span>
                      </div>

                      {/* Metadata row */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime(event.timestamp)}
                        </span>
                        {event.actor && (
                          <span className="flex items-center gap-1 min-w-0 break-all">
                            <User className="w-3 h-3 shrink-0" />
                            {event.actor}
                          </span>
                        )}
                        {event.team_name && (
                          <span className="flex items-center gap-1">
                            <Hash className="w-3 h-3" />
                            {event.team_name}
                          </span>
                        )}
                        {event.correlation_id && (
                          <span className="font-mono text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 dark:text-slate-400 px-1.5 py-0.5 rounded">
                            {event.correlation_id.substring(0, 8)}...
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expand button */}
                    <div className="flex-shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="px-4 pb-4 sm:ml-9">
                      <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-4">
                        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Event Details</h4>
                        <pre className="text-xs text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap break-all">
                          {JSON.stringify(event.details, null, 2)}
                        </pre>
                        {event.correlation_id && (
                          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                            <span className="text-xs text-slate-500 dark:text-slate-400">Correlation ID: </span>
                            <code className="text-xs font-mono text-slate-700 dark:text-slate-300 break-all">{event.correlation_id}</code>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        {/* Pagination */}
        {total > limit && (
          <div className="flex items-center justify-between gap-3 p-4 border-t border-slate-100 dark:border-slate-700">
            <Button
              onClick={() => setOffset(Math.max(0, offset - limit))}
              disabled={offset === 0}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Page {Math.floor(offset / limit) + 1} of {Math.ceil(total / limit)}
            </span>
            <Button
              onClick={() => setOffset(offset + limit)}
              disabled={offset + limit >= total}
            >
              Next
            </Button>
          </div>
        )}
      </Panel>
      )}
    </TeamPageShell>
  );
}
