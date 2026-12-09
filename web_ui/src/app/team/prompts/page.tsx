'use client';

import { useEffect, useState, useCallback } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { apiFetch } from '@/lib/apiClient';
import { isPromptSet, agentPromptPatch } from '@/lib/agentPrompts';
import {
  Save,
  CheckCircle,
  XCircle,
  Sparkles,
  Edit3,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Bot,
  AlertTriangle,
} from 'lucide-react';
import { responseError } from '@/lib/responseError';
import { Button, Chip, EmptyState, ErrorState, PageHeader, Panel, Skeleton, TeamPageShell, listRowHoverClass } from '@/components/ui-flow';

interface AgentPrompt {
  agent: string;
  displayName: string;
  description: string;
  systemPrompt: string;
  isCustom: boolean;
  inheritedFrom?: string; // 'org' | 'group' | null
  orgDefault?: string;
}

interface ProposedPromptChange {
  id: string;
  agent: string;
  currentPrompt?: string;
  proposedPrompt: string;
  reason: string;
  learnedFrom?: string;
  proposedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}


export default function TeamPromptsPage() {
  const { identity } = useIdentity();
  const [prompts, setPrompts] = useState<AgentPrompt[]>([]);
  const [proposedChanges, setProposedChanges] = useState<ProposedPromptChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'prompts' | 'proposed'>('prompts');
  const [editingAgent, setEditingAgent] = useState<string | null>(null);
  const [editedPrompt, setEditedPrompt] = useState('');
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const teamId = identity?.team_node_id;

  const loadData = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    try {
      // Load both effective and raw config to understand inheritance
      const [effectiveRes, rawRes] = await Promise.all([
        apiFetch('/api/config/me/effective'),
        apiFetch('/api/config/me/raw'),
      ]);
      
      let effectiveAgents: Record<string, any> = {};
      let teamAgents: Record<string, any> = {};
      let orgAgents: Record<string, any> = {};

      if (!effectiveRes.ok) throw await responseError(effectiveRes);
      const config = await effectiveRes.json();
      effectiveAgents = config.agents || {};

      if (rawRes.ok) {
        const rawData = await rawRes.json();
        // Extract team-level overrides and org-level defaults from raw config
        const configs = rawData.configs || {};
        const lineage = rawData.lineage || [];

        // /api/config/me/raw returns `lineage` as an ordered array of node-id
        // strings (org/root first → team/self last) and `configs` keyed by node id.
        const teamNodeId: string | undefined = lineage[lineage.length - 1];
        const orgNodeId: string | undefined = lineage[0];

        if (teamNodeId && configs[teamNodeId]) teamAgents = configs[teamNodeId].agents || {};
        if (orgNodeId && orgNodeId !== teamNodeId && configs[orgNodeId]) orgAgents = configs[orgNodeId].agents || {};
      }

      // Build prompts list from live config agents
      const agentIds = Object.keys(effectiveAgents);
      const promptsList: AgentPrompt[] = agentIds.map((agent) => {
        const teamSystem = teamAgents[agent]?.prompt?.system;
        const orgSystem = orgAgents[agent]?.prompt?.system;
        const hasTeamOverride = isPromptSet(teamSystem);
        const hasOrgDefault = isPromptSet(orgSystem);
        return {
          agent,
          displayName: effectiveAgents[agent]?.display_name || agent,
          description: effectiveAgents[agent]?.description || '',
          systemPrompt: effectiveAgents[agent]?.prompt?.system || '',
          isCustom: hasTeamOverride,
          inheritedFrom: !hasTeamOverride && hasOrgDefault ? 'org' : undefined,
          orgDefault: orgSystem,
        };
      });
      setPrompts(promptsList);
      setLoadError(null);

      // Load proposed prompt changes
      const changesRes = await apiFetch('/api/team/pending-changes');
      if (changesRes.ok) {
        const changes = await changesRes.json();
        // Filter to only prompt-type changes
        const promptChanges = changes
          .filter((c: any) => c.changeType === 'prompt')
          .map((c: any) => ({
            id: c.id,
            agent: c.diff?.after?.agent || 'unknown',
            currentPrompt: c.diff?.before?.prompt,
            proposedPrompt: c.diff?.after?.prompt || c.diff?.after?.content || '',
            reason: c.description || 'AI Pipeline learned improvement',
            learnedFrom: c.diff?.after?.learned_from,
            proposedAt: c.proposedAt,
            status: c.status,
          }));
        setProposedChanges(promptChanges.filter((c: ProposedPromptChange) => c.status === 'pending'));
      }
    } catch (e) {
      console.error('Failed to load prompts', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEdit = (agent: string, currentPrompt: string) => {
    setEditingAgent(agent);
    setEditedPrompt(currentPrompt);
  };

  const handleSave = async (agent: string) => {
    setSaving(agent);
    setMessage(null);
    try {
      const res = await apiFetch('/api/config/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentPromptPatch(agent, editedPrompt)),
      });

      if (res.ok) {
        setEditingAgent(null);
        setMessage({ type: 'success', text: 'Prompt saved!' });
        loadData(); // Refetch so the Customized badge / inheritance reflect server truth
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to save' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to save' });
    } finally {
      setSaving(null);
    }
  };

  const handleReset = async (agent: string) => {
    setSaving(agent);
    setMessage(null);
    try {
      const res = await apiFetch('/api/config/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentPromptPatch(agent, null)),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Prompt reset to default' });
        loadData(); // Refetch so the inherited/default value is shown correctly
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to reset' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to reset' });
    } finally {
      setSaving(null);
    }
  };

  const handleApprove = async (changeId: string) => {
    try {
      const res = await apiFetch(`/api/team/pending-changes/${changeId}/approve`, {
        method: 'POST',
      });
      if (res.ok) {
        setProposedChanges((prev) => prev.filter((c) => c.id !== changeId));
        setMessage({ type: 'success', text: 'Prompt change approved!' });
        loadData(); // Reload to get updated prompts
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to approve' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to approve' });
    }
  };

  const handleReject = async (changeId: string) => {
    try {
      const res = await apiFetch(`/api/team/pending-changes/${changeId}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        setProposedChanges((prev) => prev.filter((c) => c.id !== changeId));
        setMessage({ type: 'success', text: 'Prompt change rejected' });
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to reject' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to reject' });
    }
  };

  const pageHeader = (
    <PageHeader
      eyebrow="Workspace"
      title="Agent Prompts"
      subtitle="Customize system prompts for your team's AI agents."
    />
  );

  if (loading) {
    return (
      <TeamPageShell header={pageHeader}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </TeamPageShell>
    );
  }

  if (loadError && prompts.length === 0) {
    return (
      <TeamPageShell header={pageHeader}>
        <ErrorState title="Couldn't load agent prompts" message={loadError} onRetry={loadData} />
      </TeamPageShell>
    );
  }

  return (
    <TeamPageShell header={pageHeader}>
      {loadError && (
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">Refresh failed: {loadError}</p>
      )}
      {/* Message */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400'
              : 'bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-500 text-rose-700 dark:text-rose-400'
          }`}
        >
          {message.type === 'success' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0" />}
          {message.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={activeTab === 'prompts'} onClick={() => setActiveTab('prompts')}>
          Current Prompts ({prompts.length})
        </Chip>
        <Chip
          active={activeTab === 'proposed'}
          onClick={() => setActiveTab('proposed')}
          className="inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          AI Proposed ({proposedChanges.length})
        </Chip>
      </div>

      {activeTab === 'prompts' && (
        <div className="space-y-4">
          {prompts.map((prompt) => {
            const isExpanded = expandedAgent === prompt.agent;
            const isEditing = editingAgent === prompt.agent;

            return (
              <Panel key={prompt.agent}>
                <div
                  className={`p-4 cursor-pointer ${listRowHoverClass}`}
                  onClick={() => setExpandedAgent(isExpanded ? null : prompt.agent)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <Bot className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-700 dark:text-white">
                            {prompt.displayName}
                          </span>
                          {prompt.isCustom ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              Customized
                            </span>
                          ) : prompt.inheritedFrom === 'org' ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                              Inherited from Org
                            </span>
                          ) : prompt.systemPrompt ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                              Default
                            </span>
                          ) : null}
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{prompt.description}</p>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-5 h-5 shrink-0 text-slate-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-600 p-4 bg-slate-50 dark:bg-slate-900">
                    {isEditing ? (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                            System Prompt
                          </label>
                          <textarea
                            value={editedPrompt}
                            onChange={(e) => setEditedPrompt(e.target.value)}
                            rows={10}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-sm"
                            placeholder="Enter custom system prompt..."
                          />
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            This text is appended to Claude Code&apos;s built-in instructions, not replacing them.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Button variant="ghost" onClick={() => setEditingAgent(null)}>
                            Cancel
                          </Button>
                          <Button
                            variant="soft"
                            onClick={() => handleSave(prompt.agent)}
                            disabled={saving === prompt.agent}
                          >
                            {saving === prompt.agent ? (
                              <span className="live-dot w-2 h-2 rounded-full shrink-0" aria-hidden />
                            ) : (
                              <Save className="w-4 h-4" />
                            )}
                            Save Prompt
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            System Prompt
                          </label>
                          <div className="flex items-center gap-2">
                            {prompt.isCustom && (
                              <Button
                                variant="ghost"
                                className="h-8 px-3 text-xs"
                                onClick={() => handleReset(prompt.agent)}
                                disabled={saving === prompt.agent}
                              >
                                <RotateCcw className="w-3 h-3" />
                                Reset to Default
                              </Button>
                            )}
                            <Button
                              className="h-8 px-3 text-xs"
                              onClick={() => handleEdit(prompt.agent, prompt.systemPrompt)}
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </Button>
                          </div>
                        </div>
                        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg p-3 font-mono text-sm text-slate-700 dark:text-slate-300 max-h-64 overflow-y-auto whitespace-pre-wrap break-words">
                          {prompt.systemPrompt || (
                            <span className="text-slate-400 italic">No prompt configured</span>
                          )}
                        </div>
                        {prompt.inheritedFrom === 'org' && !prompt.isCustom && (
                          <div className="mt-2 p-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/40 rounded-lg">
                            <p className="text-xs text-emerald-600 dark:text-emerald-300">
                              Using org-level default. Customize this prompt to override for your team only.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      {activeTab === 'proposed' && (
        <div className="space-y-4">
          {proposedChanges.length === 0 ? (
            <EmptyState
              title="No pending AI-proposed prompt changes."
              description="The AI Pipeline will propose prompt improvements based on incident patterns."
            />
          ) : (
            proposedChanges.map((change) => {
              return (
                <Panel key={change.id} className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                            Prompt Update
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-white">
                            {change.agent}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400">{change.reason}</p>
                        {change.learnedFrom && (
                          <p className="text-xs text-slate-500 mt-1">
                            Learned from: {change.learnedFrom}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button onClick={() => handleReject(change.id)}>Reject</Button>
                      <Button variant="soft" onClick={() => handleApprove(change.id)}>
                        Approve
                      </Button>
                    </div>
                  </div>

                  {/* Diff View */}
                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg overflow-hidden">
                    {change.currentPrompt && (
                      <div className="p-3 border-b border-slate-200 dark:border-slate-600 bg-rose-50 dark:bg-rose-900/10">
                        <div className="text-xs text-rose-600 dark:text-rose-400 mb-1">- Current</div>
                        <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words font-mono max-h-32 overflow-y-auto">
                          {change.currentPrompt.slice(0, 500)}
                          {change.currentPrompt.length > 500 && '...'}
                        </pre>
                      </div>
                    )}
                    <div className="p-3 bg-green-50 dark:bg-green-900/10">
                      <div className="text-xs text-green-600 dark:text-green-400 mb-1">+ Proposed</div>
                      <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words font-mono max-h-32 overflow-y-auto">
                        {change.proposedPrompt.slice(0, 500)}
                        {change.proposedPrompt.length > 500 && '...'}
                      </pre>
                    </div>
                  </div>
                </Panel>
              );
            })
          )}
        </div>
      )}

      {/* Info */}
      <Panel className="p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm text-slate-700 dark:text-white font-semibold">
              About Custom Prompts
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Custom prompts override the default system prompts for your team's agents.
              AI Pipeline may suggest improvements based on patterns learned from your incidents.
              Use "Reset to Default" to revert to org-level defaults.
            </p>
          </div>
        </div>
      </Panel>
    </TeamPageShell>
  );
}
