'use client';

import { useState, useEffect, useCallback } from 'react';
import type { ComponentType } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { RotateCw, RefreshCw, TrendingUp, Undo2, Trash2, Construction, Zap, AlertTriangle, CheckCircle } from 'lucide-react';
import { responseError } from '@/lib/responseError';
import { PageHeader, Panel, StatCard, TeamPageShell, Button, Chip, EmptyState, ErrorState, Skeleton } from '@/components/ui-flow';

interface Remediation {
  id: string;
  action_type: string;
  target: string;
  reason: string;
  parameters: Record<string, unknown>;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  rollback_action?: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed' | 'failed';
  proposed_at: string;
  proposed_by?: string;
  reviewed_at?: string;
  reviewed_by?: string;
  review_comment?: string;
  executed_at?: string;
  execution_result?: Record<string, unknown>;
  execution_error?: string;
}

const urgencyColors: Record<string, string> = {
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  critical: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
};

const statusColors: Record<string, string> = {
  pending: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
  approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  executed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  failed: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
};

const actionIcons: Record<string, ComponentType<{ className?: string }>> = {
  restart_pod: RotateCw,
  restart_deployment: RefreshCw,
  scale_deployment: TrendingUp,
  rollback_deployment: Undo2,
  delete_pod: Trash2,
  drain_node: Construction,
  default: Zap,
};

function ActionIcon({ type }: { type: string }) {
  const Icon = actionIcons[type] || actionIcons.default;
  return (
    <span className="p-2 rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 shrink-0">
      <Icon className="w-4 h-4" />
    </span>
  );
}

export default function RemediationsPage() {
  const { identity, loading: authLoading } = useIdentity();
  const [remediations, setRemediations] = useState<Remediation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'executed'>('pending');
  const [selectedRemediation, setSelectedRemediation] = useState<Remediation | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const fetchRemediations = useCallback(async () => {
    if (!identity?.org_id) return;
    setLoadError(null);
    try {
      const statusParam = filter === 'all' ? '' : `?status=${filter}`;
      const res = await fetch(`/api/admin/orgs/${identity.org_id}/remediations${statusParam}`);
      if (!res.ok) throw await responseError(res);
      const data = await res.json();
      setRemediations(data);
    } catch (error) {
      console.error('Failed to fetch remediations:', error);
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [identity?.org_id, filter]);

  useEffect(() => {
    fetchRemediations();
    
    // Poll for updates every 10 seconds (important for real-time approval)
    const interval = setInterval(fetchRemediations, 10000);
    return () => clearInterval(interval);
  }, [fetchRemediations]);

  const handleReview = async (action: 'approve' | 'reject') => {
    if (!selectedRemediation || !identity?.org_id) return;
    
    setReviewing(true);
    try {
      const res = await fetch(
        `/api/admin/orgs/${identity.org_id}/remediations/${selectedRemediation.id}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, comment: reviewComment }),
        }
      );
      
      if (res.ok) {
        setSelectedRemediation(null);
        setReviewComment('');
        fetchRemediations();
      } else {
        alert('Failed to submit review');
      }
    } catch (error) {
      console.error('Review failed:', error);
    } finally {
      setReviewing(false);
    }
  };

  const handleRollback = async (remediation: Remediation) => {
    if (!identity?.org_id) return;
    
    if (!confirm(`Are you sure you want to rollback "${remediation.action_type}" on ${remediation.target}?`)) {
      return;
    }
    
    try {
      const res = await fetch(
        `/api/admin/orgs/${identity.org_id}/remediations/${remediation.id}/rollback`,
        { method: 'POST' }
      );
      
      if (res.ok) {
        fetchRemediations();
      } else {
        alert('Failed to initiate rollback');
      }
    } catch (error) {
      console.error('Rollback failed:', error);
    }
  };

  const pendingCount = remediations.filter(r => r.status === 'pending').length;
  const criticalCount = remediations.filter(r => r.urgency === 'critical' && r.status === 'pending').length;

  const pageHeader = (
    <PageHeader
      eyebrow="Organization"
      title="Remediations"
      subtitle="Review and approve auto-remediation actions proposed by agents"
      actions={
        criticalCount > 0 ? (
          <span className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-rose-100 text-rose-700 text-sm font-bold dark:bg-rose-900/30 dark:text-rose-400">
            <AlertTriangle className="w-4 h-4" />
            {criticalCount} Critical
          </span>
        ) : undefined
      }
    />
  );

  if (authLoading || loading) {
    return (
      <TeamPageShell header={pageHeader}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </TeamPageShell>
    );
  }

  const executedCount = remediations.filter(r => r.status === 'executed').length;
  const failedCount = remediations.filter(r => r.status === 'failed').length;
  const labelCls = 'block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <TeamPageShell header={pageHeader}>
      {/* Stats: hidden when the load failed so zeros don't pose as real counts */}
      {!(loadError && remediations.length === 0) && (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Pending approval" value={pendingCount} tone={pendingCount > 0 ? 'warning' : undefined} />
        <StatCard label="Executed" value={executedCount} tone={executedCount > 0 ? 'success' : undefined} />
        <StatCard label="Rejected" value={remediations.filter(r => r.status === 'rejected').length} />
        <StatCard label="Failed" value={failedCount} tone={failedCount > 0 ? 'danger' : undefined} />
      </div>
      )}

      {/* Filter */}
      <div className="flex flex-wrap gap-2">
        {(['pending', 'all', 'executed'] as const).map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </Chip>
        ))}
      </div>

      {/* Remediation List */}
      <div className="space-y-4">
        {loadError && remediations.length > 0 && (
          <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">Refresh failed: {loadError}</p>
        )}
        {loadError && remediations.length === 0 ? (
          <ErrorState title="Couldn't load remediations" message={loadError} onRetry={fetchRemediations} />
        ) : remediations.length === 0 ? (
          <EmptyState
            title={filter === 'all' ? 'No remediations' : `No ${filter} remediations`}
            description={
              filter === 'pending'
                ? 'When an investigation proposes a fix, it waits here for approval.'
                : 'Remediations proposed by investigations will be listed here.'
            }
            action={
              filter !== 'all' ? (
                <Button variant="soft" onClick={() => setFilter('all')}>Show all remediations</Button>
              ) : undefined
            }
          />
        ) : (
          remediations.map((rem) => (
            <Panel
              key={rem.id}
              className={`p-6 ${
                rem.urgency === 'critical' && rem.status === 'pending'
                  ? '!shadow-[inset_0_0_0_2px_var(--color-rose-300)]'
                  : ''
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    <ActionIcon type={rem.action_type} />
                    <h3 className="text-lg font-semibold text-slate-700 dark:text-white">
                      {rem.action_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${urgencyColors[rem.urgency]}`}>
                      {rem.urgency.toUpperCase()}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusColors[rem.status]}`}>
                      {rem.status}
                    </span>
                  </div>

                  <div className="mb-2">
                    <span className="font-mono text-sm text-slate-700 bg-slate-100 dark:bg-slate-700 dark:text-slate-300 px-2 py-1 rounded break-all">
                      {rem.target}
                    </span>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300 mb-3">{rem.reason}</p>

                  {rem.parameters && Object.keys(rem.parameters).length > 0 && (
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-2 break-all">
                      <span className="font-semibold">Parameters:</span>{' '}
                      <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                        {JSON.stringify(rem.parameters)}
                      </code>
                    </div>
                  )}

                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Proposed {new Date(rem.proposed_at).toLocaleString()}
                    {rem.proposed_by && ` by ${rem.proposed_by}`}
                  </div>

                  {rem.execution_error && (
                    <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm break-words dark:bg-rose-900/20 dark:border-rose-500 dark:text-rose-400">
                      <span className="font-semibold">Error:</span> {rem.execution_error}
                    </div>
                  )}

                  {rem.execution_result && (
                    <div className="mt-3 p-3 bg-green-50 rounded-xl text-green-700 text-sm break-all dark:bg-green-900/20 dark:text-green-400">
                      <span className="font-semibold">Result:</span>{' '}
                      <code>{JSON.stringify(rem.execution_result)}</code>
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col gap-2 shrink-0">
                  {rem.status === 'pending' && (
                    <Button variant="soft" onClick={() => setSelectedRemediation(rem)}>
                      Review
                    </Button>
                  )}

                  {rem.status === 'executed' && rem.rollback_action && (
                    <Button variant="soft" onClick={() => handleRollback(rem)}>
                      Rollback
                    </Button>
                  )}
                </div>
              </div>
            </Panel>
          ))
        )}
      </div>

      {/* Review Modal */}
      {selectedRemediation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700">
              <h2 className="text-xl font-semibold text-slate-700 dark:text-white">
                Review Remediation
              </h2>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className={labelCls}>
                  Action
                </label>
                <div className="flex items-center gap-2">
                  <ActionIcon type={selectedRemediation.action_type} />
                  <span className="font-semibold text-slate-700 dark:text-white">
                    {selectedRemediation.action_type.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  Target
                </label>
                <code className="block bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl font-mono break-all">
                  {selectedRemediation.target}
                </code>
              </div>

              <div>
                <label className={labelCls}>
                  Reason
                </label>
                <p className="text-slate-700 bg-slate-50 dark:bg-slate-700 dark:text-slate-300 p-3 rounded-xl">
                  {selectedRemediation.reason}
                </p>
              </div>

              {selectedRemediation.rollback_action && (
                <div>
                  <label className={labelCls}>
                    Rollback Plan
                  </label>
                  <p className="text-slate-600 bg-amber-50 dark:bg-amber-500/10 dark:text-slate-300 p-3 rounded-xl">
                    {selectedRemediation.rollback_action}
                  </p>
                </div>
              )}

              <div>
                <label className={labelCls}>
                  Comment (optional)
                </label>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 bg-white text-slate-700 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] dark:bg-slate-800 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] focus:outline-none"
                  rows={3}
                  placeholder="Add a comment..."
                />
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-700 flex flex-wrap justify-end gap-3">
              <Button
                variant="ghost"
                onClick={() => {
                  setSelectedRemediation(null);
                  setReviewComment('');
                }}
                disabled={reviewing}
              >
                Cancel
              </Button>
              <Button
                onClick={() => handleReview('reject')}
                className="text-rose-600 dark:text-rose-400"
                disabled={reviewing}
              >
                {reviewing ? 'Processing...' : 'Reject'}
              </Button>
              <Button
                variant="soft"
                onClick={() => handleReview('approve')}
                disabled={reviewing}
              >
                <CheckCircle className="w-4 h-4" />
                {reviewing ? 'Processing...' : 'Approve & Execute'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </TeamPageShell>
  );
}
