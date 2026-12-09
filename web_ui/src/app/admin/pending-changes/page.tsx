'use client';

import { useEffect, useState, useCallback } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { 
  Clock, 
  CheckCircle, 
  XCircle,
  AlertTriangle,
  RefreshCcw,
  FileText,
  Wrench,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { responseError } from '@/lib/responseError';
import { PageHeader, Panel, TeamPageShell, Button, Chip, EmptyState, ErrorState, Skeleton, listRowHoverClass } from '@/components/ui-flow';

interface PendingChange {
  id: string;
  org_id: string;
  node_id: string;
  change_type: string;
  change_path: string | null;
  proposed_value: any;
  previous_value: any;
  requested_by: string;
  requested_at: string;
  reason: string | null;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_comment: string | null;
}

export default function PendingChangesPage() {
  const { identity, loading: identityLoading } = useIdentity();
  const [changes, setChanges] = useState<PendingChange[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const orgId = identity?.org_id || defaultOrgId();
  const isAdmin = identity?.role === 'admin';

  const loadChanges = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      params.set('limit', '100');
      
      const res = await apiFetch(`/api/admin/orgs/${orgId}/pending-changes?${params}`);
      if (!res.ok) throw await responseError(res);
      const data = await res.json();
      setChanges(data.items || []);
    } catch (e) {
      console.error('Failed to load pending changes', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, isAdmin, statusFilter]);

  useEffect(() => {
    if (isAdmin) {
      loadChanges();
    }
  }, [isAdmin, loadChanges]);

  const handleReview = async (changeId: string, action: 'approve' | 'reject') => {
    setReviewingId(changeId);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/pending-changes/${changeId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, comment: reviewComment }),
      });
      if (res.ok) {
        setReviewComment('');
        loadChanges();
      } else {
        const err = await res.json();
        alert(err.detail || 'Review failed');
      }
    } catch (e: any) {
      alert(e?.message || 'Review failed');
    } finally {
      setReviewingId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const getChangeIcon = (type: string) => {
    switch (type) {
      case 'prompt':
        return <FileText className="w-5 h-5 text-slate-500 dark:text-slate-400" />;
      case 'tools':
        return <Wrench className="w-5 h-5 text-slate-500 dark:text-slate-400" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-slate-500 dark:text-slate-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" /> Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return null;
    }
  };

  const pageHeader = (
    <PageHeader
      eyebrow="Organization"
      title="Proposed Changes"
      subtitle="Review and approve configuration changes that require admin approval."
    />
  );

  if (identityLoading) {
    return (
      <TeamPageShell header={pageHeader}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </TeamPageShell>
    );
  }

  if (!isAdmin) {
    return (
      <TeamPageShell header={pageHeader}>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center dark:bg-rose-900/20 dark:border-rose-500">
          <p className="text-rose-700 dark:text-rose-400">Admin access required</p>
        </div>
      </TeamPageShell>
    );
  }

  const labelCls = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1';

  return (
    <TeamPageShell header={pageHeader}>
      {/* Filters */}
      <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
      <div className="flex flex-wrap gap-2">
        {['pending', 'approved', 'rejected', ''].map((status) => (
          <Chip
            key={status || 'all'}
            active={statusFilter === status}
            onClick={() => setStatusFilter(status)}
          >
            {status === '' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
          </Chip>
        ))}
      </div>
      </div>
      <Button onClick={loadChanges} disabled={loading} title="Refresh" className="max-sm:px-3 shrink-0">
        <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        <span className="max-sm:sr-only">Refresh</span>
      </Button>
      </div>
      {loadError && changes.length > 0 && (
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">Refresh failed: {loadError}</p>
      )}

      {/* Changes List */}
      {loading && changes.length === 0 ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : loadError && changes.length === 0 ? (
        <ErrorState title="Couldn't load pending changes" message={loadError} onRetry={loadChanges} />
      ) : changes.length === 0 ? (
        <EmptyState
          title={statusFilter ? `No ${statusFilter} changes` : 'No changes'}
          description="Config and knowledge changes proposed by teams will appear here for review."
          action={
            statusFilter ? (
              <Button variant="secondary" onClick={() => setStatusFilter('')}>Show all changes</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {changes.map((change) => (
            <Panel key={change.id}>
              {/* Header */}
              <div
                className={`p-4 flex items-center justify-between gap-3 cursor-pointer ${listRowHoverClass}`}
                onClick={() => setExpandedId(expandedId === change.id ? null : change.id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getChangeIcon(change.change_type)}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-700 dark:text-white">
                        {change.change_type === 'prompt' ? 'Custom Prompt' : 
                         change.change_type === 'tools' ? 'Tool Enablement' : 
                         change.change_type}
                      </span>
                      {getStatusBadge(change.status)}
                    </div>
                    <div className="text-sm text-slate-500 dark:text-slate-400 break-words">
                      {change.node_id} • Requested by {change.requested_by} • {formatDate(change.requested_at)}
                    </div>
                  </div>
                </div>
                {expandedId === change.id ? (
                  <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                )}
              </div>

              {/* Expanded Content */}
              {expandedId === change.id && (
                <div className="border-t border-slate-100 dark:border-slate-700 p-4 space-y-4">
                  {/* Change Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="min-w-0">
                      <label className={labelCls}>Previous Value</label>
                      <pre className="p-3 bg-slate-50 text-slate-700 dark:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-mono overflow-auto max-h-40">
                        {JSON.stringify(change.previous_value, null, 2) || 'null'}
                      </pre>
                    </div>
                    <div className="min-w-0">
                      <label className={labelCls}>Proposed Value</label>
                      <pre className="p-3 bg-green-50 text-slate-700 border border-green-200 dark:bg-green-900/20 dark:text-slate-300 dark:border-green-800 rounded-xl text-xs font-mono overflow-auto max-h-40">
                        {JSON.stringify(change.proposed_value, null, 2) || 'null'}
                      </pre>
                    </div>
                  </div>

                  {change.reason && (
                    <div>
                      <label className={labelCls}>Reason</label>
                      <p className="text-sm text-slate-700 dark:text-slate-300">{change.reason}</p>
                    </div>
                  )}

                  {/* Review Actions */}
                  {change.status === 'pending' && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                      <label className={labelCls}>Review Comment (optional)</label>
                      <textarea
                        value={expandedId === change.id ? reviewComment : ''}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Add a comment..."
                        rows={2}
                        className="w-full px-3 py-2 rounded-xl bg-white text-slate-700 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] dark:bg-slate-800 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] text-sm mb-3 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="soft"
                          onClick={() => handleReview(change.id, 'approve')}
                          disabled={reviewingId === change.id}
                        >
                          <CheckCircle className="w-4 h-4" />
                          {reviewingId === change.id ? 'Approving...' : 'Approve & Apply'}
                        </Button>
                        <Button
                          onClick={() => handleReview(change.id, 'reject')}
                          disabled={reviewingId === change.id}
                          className="text-rose-600 dark:text-rose-400"
                        >
                          <XCircle className="w-4 h-4" />
                          {reviewingId === change.id ? 'Rejecting...' : 'Reject'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Review Result */}
                  {change.status !== 'pending' && change.reviewed_by && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                      <div className="text-sm">
                        <span className="text-slate-500 dark:text-slate-400">Reviewed by </span>
                        <span className="font-semibold text-slate-700 dark:text-white">{change.reviewed_by}</span>
                        <span className="text-slate-500 dark:text-slate-400"> on </span>
                        <span className="text-slate-700 dark:text-white">{change.reviewed_at ? formatDate(change.reviewed_at) : 'N/A'}</span>
                      </div>
                      {change.review_comment && (
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 italic">"{change.review_comment}"</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </TeamPageShell>
  );
}
