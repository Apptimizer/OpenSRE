'use client';

import { RequireRole } from '@/components/RequireRole';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { useIdentity } from '@/lib/useIdentity';
import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Copy,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  Search,
  Filter,
  MoreVertical,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  Plus,
  ChevronDown,
} from 'lucide-react';
import { TeamPageShell, PageHeader, Panel, Button, EmptyState, Skeleton, listRowHoverClass } from '@/components/ui-flow';

type TokenStatus = 'active' | 'expiring' | 'unused' | 'revoked';

interface Token {
  token_id: string;
  team_node_id: string;
  team_name?: string;
  issued_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  issued_by: string;
  total_requests?: number;
  status: TokenStatus;
}

interface TokenHealth {
  active: number;
  expiring: number;
  unused: number;
  revoked: number;
}

export default function TokenManagementPage() {
  const { identity } = useIdentity();
  const orgId = identity?.org_id || defaultOrgId();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [health, setHealth] = useState<TokenHealth>({ active: 0, expiring: 0, unused: 0, revoked: 0 });
  const [teams, setTeams] = useState<Array<{ node_id: string; name: string }>>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<TokenStatus | 'all'>('all');

  // Selected tokens for bulk operations
  const [selectedTokens, setSelectedTokens] = useState<Set<string>>(new Set());

  // Modals
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [tokenDetailsModalOpen, setTokenDetailsModalOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<Token | null>(null);

  // Issue token wizard state
  const [issueStep, setIssueStep] = useState(1);
  const [issueTeamId, setIssueTeamId] = useState('');
  const [issueExpiryDays, setIssueExpiryDays] = useState(90);
  const [issuedTokenSecret, setIssuedTokenSecret] = useState<string | null>(null);
  const [tokenSavedConfirmed, setTokenSavedConfirmed] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    loadTokens();
    loadTeams();
  }, [orgId]);

  const loadTeams = async () => {
    try {
      const res = await fetch(`/api/admin/orgs/${orgId}/nodes`);
      if (!res.ok) {
        console.error('Failed to load teams');
        return;
      }
      const nodes = await res.json();
      const teamNodes = nodes
        .filter((n: any) => n.node_type === 'team')
        .map((n: any) => ({ node_id: n.node_id, name: n.name || n.node_id }));
      setTeams(teamNodes);
    } catch (e) {
      console.error('Failed to load teams:', e);
    }
  };

  const loadTokens = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orgs/${orgId}/tokens`);

      if (!res.ok) {
        let detail = res.statusText || `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
          else if (body?.error) detail = body.error;
        } catch {
          /* keep statusText */
        }
        throw new Error(`Failed to load tokens: ${detail}`);
      }

      const data = await res.json();
      const fetchedTokens: Token[] = (data.tokens || []).map((t: any) => ({
        ...t,
        status: t.status as TokenStatus,
      }));

      setTokens(fetchedTokens);

      // Calculate health stats
      const healthStats = {
        active: fetchedTokens.filter((t) => t.status === 'active').length,
        expiring: fetchedTokens.filter((t) => t.status === 'expiring').length,
        unused: fetchedTokens.filter((t) => t.status === 'unused').length,
        revoked: fetchedTokens.filter((t) => t.status === 'revoked').length,
      };
      setHealth(healthStats);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setIsLoading(false);
    }
  };

  const handleIssueToken = async () => {
    // Issue token workflow
    if (issueStep < 3) {
      setIssueStep(issueStep + 1);
      return;
    }

    // Final step - actually issue the token
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/orgs/${orgId}/teams/${issueTeamId}/tokens`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expires_in_days: issueExpiryDays,
        }),
      });

      if (!res.ok) {
        throw new Error(`Failed to issue token: ${res.statusText}`);
      }

      const data = await res.json();
      setIssuedTokenSecret(data.token);

      // Reload tokens
      await loadTokens();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevokeToken = async (tokenId: string, reason?: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/orgs/${orgId}/tokens/bulk-revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token_ids: [tokenId],
          reason: reason || 'Revoked via admin UI',
        }),
      });

      if (!res.ok) {
        throw new Error(`Failed to revoke token: ${res.statusText}`);
      }

      await loadTokens();
      setRevokeModalOpen(false);
      setSelectedToken(null);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setIsLoading(false);
    }
  };

  const filteredTokens = tokens.filter((token) => {
    // Search filter
    if (searchQuery && !token.token_id.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(token.team_name?.toLowerCase().includes(searchQuery.toLowerCase()))) {
      return false;
    }

    // Team filter
    if (teamFilter !== 'all' && token.team_node_id !== teamFilter) {
      return false;
    }

    // Status filter
    if (statusFilter !== 'all' && token.status !== statusFilter) {
      return false;
    }

    return true;
  });

  const uniqueTeams = teams.map((t) => t.node_id);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatRelativeTime = (dateString: string | null) => {
    if (!dateString) return 'Never';
    const diff = Date.now() - new Date(dateString).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  const getStatusBadge = (status: TokenStatus) => {
    switch (status) {
      case 'active':
        return <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded-full"><CheckCircle className="w-3 h-3" /> Active</span>;
      case 'expiring':
        return <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full"><Clock className="w-3 h-3" /> Expiring</span>;
      case 'unused':
        return <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full"><AlertCircle className="w-3 h-3" /> Unused</span>;
      case 'revoked':
        return <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/20 px-2 py-0.5 rounded-full"><XCircle className="w-3 h-3" /> Revoked</span>;
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500';
  const checkboxClass = 'rounded border-slate-300 accent-emerald-600';
  const thClass = 'px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap';
  const detailRowClass = 'flex justify-between gap-4';
  const detailLabelClass = 'text-slate-600 dark:text-slate-400';

  return (
    <RequireRole role="admin" fallbackHref="/">
      <TeamPageShell
        header={
          <PageHeader
            eyebrow="Admin"
            title="Token Management"
            subtitle="Manage authentication tokens across all teams"
            actions={
              <Button
                variant="soft"
                onClick={() => {
                  setIssueModalOpen(true);
                  setIssueStep(1);
                  setIssueTeamId('');
                  setIssueExpiryDays(90);
                  setIssuedTokenSecret(null);
                  setTokenSavedConfirmed(false);
                }}
              >
                <Plus className="w-4 h-4" /> Issue Token
              </Button>
            }
          />
        }
      >
        {!orgId && (
          <div className="text-sm text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-500/40 rounded-xl p-3">
            Loading organization information...
          </div>
        )}

        {error && (
          <div className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-500/40 rounded-xl p-3">
            {error}
          </div>
        )}

        {/* Token Health Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Kpi label="Active tokens" value={health.active} icon={CheckCircle} />
          <Kpi label="Expiring soon" value={health.expiring} icon={Clock} tone="text-amber-600 dark:text-amber-400" note="< 7 days" />
          <Kpi label="Unused" value={health.unused} icon={AlertCircle} note="Never used" />
          <Kpi label="Revoked" value={health.revoked} icon={XCircle} tone="text-rose-600 dark:text-rose-400" />
        </div>

        {/* Filters */}
        <Panel className="p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 min-w-0 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by token ID or team name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`${inputClass} pl-10`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className={`${inputClass} !w-auto max-w-full`}
              aria-label="Filter by team"
            >
              <option value="all">All Teams</option>
              {teams.map((team) => (
                <option key={team.node_id} value={team.node_id}>{team.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TokenStatus | 'all')}
              className={`${inputClass} !w-auto`}
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="expiring">Expiring</option>
              <option value="unused">Unused</option>
              <option value="revoked">Revoked</option>
            </select>

            <Button onClick={loadTokens} disabled={isLoading} className="justify-center">
              <RefreshCcw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            </div>
          </div>
        </Panel>

        {/* Bulk Actions */}
        {selectedTokens.size > 0 && (
          <Panel className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {selectedTokens.size} token{selectedTokens.size > 1 ? 's' : ''} selected
              </span>
              <div className="flex flex-wrap gap-2">
                <Button className="text-rose-600 dark:text-rose-400">
                  Revoke Selected
                </Button>
                <Button>
                  Export to CSV
                </Button>
              </div>
            </div>
          </Panel>
        )}

        {/* Token List Table */}
        {isLoading && tokens.length === 0 ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : filteredTokens.length === 0 ? (
          <EmptyState
            title="No tokens found"
            description={statusFilter !== 'all' || teamFilter !== 'all' || searchQuery ? 'Try adjusting your filters.' : 'Issue your first token to get started.'}
          />
        ) : (
        <>
        <ul className="md:hidden space-y-3">
          {filteredTokens.map((token) => (
            <li key={token.token_id}>
              <Panel className="p-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Select token ${token.token_id}`}
                    checked={selectedTokens.has(token.token_id)}
                    onChange={(e) => {
                      const newSelected = new Set(selectedTokens);
                      if (e.target.checked) newSelected.add(token.token_id);
                      else newSelected.delete(token.token_id);
                      setSelectedTokens(newSelected);
                    }}
                    className={`${checkboxClass} mt-1`}
                  />
                  <div className="flex-1 min-w-0">
                    <button
                      onClick={() => {
                        setSelectedToken(token);
                        setTokenDetailsModalOpen(true);
                      }}
                      title={token.token_id}
                      className="block max-w-full truncate font-mono text-sm text-emerald-600 dark:text-emerald-300 hover:underline"
                    >
                      {token.token_id}
                    </button>
                    <div className="mt-1 text-sm text-slate-900 dark:text-slate-100 truncate">{token.team_name || token.team_node_id}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {getStatusBadge(token.status)}
                      <span>Expires {token.expires_at ? formatDate(token.expires_at) : 'never'}</span>
                    </div>
                  </div>
                  <button aria-label="Token actions" className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded">
                    <MoreVertical className="w-4 h-4 text-slate-500" />
                  </button>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
        <Panel className="hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-200 dark:border-slate-600">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all tokens"
                      checked={selectedTokens.size === filteredTokens.length && filteredTokens.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedTokens(new Set(filteredTokens.map((t) => t.token_id)));
                        } else {
                          setSelectedTokens(new Set());
                        }
                      }}
                      className={checkboxClass}
                    />
                  </th>
                  <th className={thClass}>Token ID</th>
                  <th className={thClass}>Team</th>
                  <th className={thClass}>Issued</th>
                  <th className={thClass}>Expires</th>
                  <th className={thClass}>Last Used</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredTokens.map((token) => (
                    <tr key={token.token_id} className={listRowHoverClass}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select token ${token.token_id}`}
                          checked={selectedTokens.has(token.token_id)}
                          onChange={(e) => {
                            const newSelected = new Set(selectedTokens);
                            if (e.target.checked) {
                              newSelected.add(token.token_id);
                            } else {
                              newSelected.delete(token.token_id);
                            }
                            setSelectedTokens(newSelected);
                          }}
                          className={checkboxClass}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => {
                            setSelectedToken(token);
                            setTokenDetailsModalOpen(true);
                          }}
                          className="font-mono text-sm text-emerald-600 dark:text-emerald-300 hover:underline whitespace-nowrap"
                        >
                          {token.token_id}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-900 dark:text-slate-100 whitespace-nowrap">{token.team_name || token.team_node_id}</td>
                      <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatDate(token.issued_at)}</td>
                      <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">{token.expires_at ? formatDate(token.expires_at) : 'Never'}</td>
                      <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatRelativeTime(token.last_used_at)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{getStatusBadge(token.status)}</td>
                      <td className="px-4 py-3">
                        <button aria-label="Token actions" className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded">
                          <MoreVertical className="w-4 h-4 text-slate-500" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
        </>
        )}

        {/* Issue Token Modal */}
        {issueModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setIssueModalOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label="Issue New Token" className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Issue New Token</h2>
                <button aria-label="Close" onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">✕</button>
              </div>

              <div className="p-6 space-y-4">
                {issueStep === 1 && (
                  <>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">Step 1 of 3: Select Team</div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Team</label>
                      <select
                        value={issueTeamId}
                        onChange={(e) => setIssueTeamId(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Select team...</option>
                        {teams.map((team) => (
                          <option key={team.node_id} value={team.node_id}>{team.name}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {issueStep === 2 && (
                  <>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">Step 2 of 3: Set Expiration</div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Token expiration:</label>
                      {[30, 60, 90, 180, 365, null].map((days) => (
                        <label key={days || 'never'} className="flex items-center gap-3 p-3 border border-slate-200 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            checked={issueExpiryDays === days}
                            onChange={() => setIssueExpiryDays(days as number)}
                            className="accent-emerald-600"
                          />
                          <span className="text-sm text-slate-900 dark:text-slate-100">
                            {days ? `${days} days${days === 90 ? ' (recommended)' : ''}` : 'Never expire (not recommended)'}
                          </span>
                        </label>
                      ))}
                    </div>
                    {issueExpiryDays && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        Expires on: {new Date(Date.now() + issueExpiryDays * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                      </p>
                    )}
                  </>
                )}

                {issueStep === 3 && !issuedTokenSecret && (
                  <>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">Step 3 of 3: Review</div>
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 space-y-2 text-slate-900 dark:text-slate-100">
                      <div className="text-sm"><span className="font-medium">Team:</span> {teams.find(t => t.node_id === issueTeamId)?.name || issueTeamId}</div>
                      <div className="text-sm"><span className="font-medium">Expires:</span> {issueExpiryDays ? `${issueExpiryDays} days` : 'Never'}</div>
                    </div>
                  </>
                )}

                {issuedTokenSecret && (
                  <>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">Step 3 of 3: Copy Token</div>
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-500/40 rounded-lg p-4">
                      <div className="flex items-start gap-2 text-amber-900 dark:text-amber-100 text-sm mb-3">
                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong>This token will only be shown once!</strong><br />
                          Save it securely.
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 min-w-0 bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-500/40 rounded p-3 text-xs font-mono break-all text-slate-900 dark:text-slate-100">
                          {issuedTokenSecret}
                        </code>
                        <Button aria-label="Copy token" onClick={() => navigator.clipboard.writeText(issuedTokenSecret)}>
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 mt-4">
                      <input
                        type="checkbox"
                        checked={tokenSavedConfirmed}
                        onChange={(e) => setTokenSavedConfirmed(e.target.checked)}
                        className={checkboxClass}
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-300">I have saved this token securely</span>
                    </label>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 p-6 border-t border-slate-200 dark:border-slate-700">
                {issueStep > 1 && !issuedTokenSecret && (
                  <Button onClick={() => setIssueStep(issueStep - 1)}>
                    ← Back
                  </Button>
                )}
                {!issuedTokenSecret ? (
                  <Button
                    variant="soft"
                    onClick={handleIssueToken}
                    disabled={issueStep === 1 && !issueTeamId}
                  >
                    {issueStep === 3 ? 'Issue Token' : 'Next →'}
                  </Button>
                ) : (
                  <Button
                    variant="soft"
                    onClick={() => setIssueModalOpen(false)}
                    disabled={!tokenSavedConfirmed}
                  >
                    Done
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Token Details Modal */}
        {tokenDetailsModalOpen && selectedToken && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setTokenDetailsModalOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label="Token Details" className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-4 p-6 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white break-all">Token Details: {selectedToken.token_id}</h2>
                <button aria-label="Close" onClick={() => setTokenDetailsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">✕</button>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Basic Information</h3>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 space-y-2 text-sm text-slate-900 dark:text-slate-100">
                    <div className={detailRowClass}><span className={detailLabelClass}>Token ID:</span><span className="font-mono break-all text-right">{selectedToken.token_id}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Team:</span><span>{selectedToken.team_name || selectedToken.team_node_id}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Issued By:</span><span>{selectedToken.issued_by}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Issued Date:</span><span>{formatDate(selectedToken.issued_at)}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Expires Date:</span><span>{selectedToken.expires_at ? formatDate(selectedToken.expires_at) : 'Never'}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Status:</span><span>{getStatusBadge(selectedToken.status)}</span></div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Usage Statistics</h3>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 space-y-2 text-sm text-slate-900 dark:text-slate-100">
                    <div className={detailRowClass}><span className={detailLabelClass}>Total Requests:</span><span className="font-semibold">{selectedToken.total_requests?.toLocaleString() || 0}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>Last Used:</span><span>{formatRelativeTime(selectedToken.last_used_at)}</span></div>
                    <div className={detailRowClass}><span className={detailLabelClass}>First Used:</span><span>{formatDate(selectedToken.issued_at)}</span></div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button>
                    View Full Audit Log
                  </Button>
                  {!selectedToken.revoked_at && (
                    <>
                      <Button variant="soft">
                        Extend Expiry
                      </Button>
                      <Button
                        onClick={() => {
                          setTokenDetailsModalOpen(false);
                          setRevokeModalOpen(true);
                        }}
                        className="text-rose-600 dark:text-rose-400"
                      >
                        Revoke Token
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </TeamPageShell>
    </RequireRole>
  );
}

function Kpi({ label, value, icon: Icon, tone, note }: { label: string; value: number; icon?: LucideIcon; tone?: string; note?: string }) {
  return (
    <Panel className="p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-slate-400" />}
      </div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums ${value > 0 && tone ? tone : 'text-slate-900 dark:text-white'}`}>{value}</div>
      {note && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{note}</p>}
    </Panel>
  );
}
