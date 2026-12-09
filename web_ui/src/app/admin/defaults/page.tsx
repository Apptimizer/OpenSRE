'use client';

import { useEffect, useState, useCallback } from 'react';
import { RequireRole } from '@/components/RequireRole';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { useIdentity } from '@/lib/useIdentity';
import { isPromptSet, agentPromptPatch, buildAgentList } from '@/lib/agentPrompts';
import { responseError } from '@/lib/responseError';
import { Button, Chip, EmptyState, ErrorState, PageHeader, Panel, Skeleton, TeamPageShell, listRowHoverClass } from '@/components/ui-flow';
import {
  MessageSquareText,
  Server,
  Save,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Bot,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
} from 'lucide-react';

interface MCPServer {
  name: string;
  type: string;
  transport: string;
  url?: string;
  command?: string;
  args?: string[];
  enabled: boolean;
}

interface AgentPrompt {
  agent: string;
  prompt: string;
}

export default function OrgDefaultsPage() {
  const { identity } = useIdentity();
  const [activeTab, setActiveTab] = useState<'prompts' | 'mcps'>('prompts');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Prompts state
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [agentList, setAgentList] = useState<{ agent: string; displayName: string; description: string }[]>([]);
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [editingAgent, setEditingAgent] = useState<string | null>(null);
  const [editedPrompt, setEditedPrompt] = useState('');

  // MCPs state
  const [mcpServers, setMcpServers] = useState<MCPServer[]>([]);
  const [showAddMcp, setShowAddMcp] = useState(false);
  const [newMcp, setNewMcp] = useState<MCPServer>({
    name: '',
    type: 'custom',
    transport: 'stdio',
    enabled: true,
  });

  const orgId = identity?.org_id || defaultOrgId();

  // Load org-level config
  const loadOrgConfig = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [effectiveRes, rawRes] = await Promise.all([
        apiFetch(`/api/admin/orgs/${orgId}/config/${orgId}/effective`),
        apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`),
      ]);
      if (!effectiveRes.ok) throw await responseError(effectiveRes);
      if (!rawRes.ok) throw await responseError(rawRes);

      if (effectiveRes.ok) {
        const effective = await effectiveRes.json();
        const agents = effective.agents || {};

        setAgentList(buildAgentList(agents));

        const flat: Record<string, string> = {};
        for (const id of Object.keys(agents)) {
          const sys = agents[id]?.prompt?.system;
          if (typeof sys === 'string') flat[id] = sys;
        }
        setPrompts(flat);
      }

      if (rawRes.ok) {
        const json = await rawRes.json();
        const raw = json.config || {};
        const rawAgents = raw.agents || {};
        const configuredMap: Record<string, boolean> = {};
        for (const id of Object.keys(rawAgents)) {
          configuredMap[id] = isPromptSet(rawAgents[id]?.prompt?.system);
        }
        setConfigured(configuredMap);
        setMcpServers(raw.mcp_servers || []);
      }
    } catch (e) {
      console.error('Failed to load org config', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadOrgConfig();
  }, [loadOrgConfig]);

  // Save prompts
  const handleSavePrompt = async (agent: string) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patch: agentPromptPatch(agent, editedPrompt) }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const name = agentList.find((a) => a.agent === agent)?.displayName || agent;
        setEditingAgent(null);
        if (data?.status === 'pending_approval') {
          // Org policy requires approval — the change is queued, not applied.
          setMessage({ type: 'success', text: `${name} prompt change submitted for approval.` });
        } else {
          setPrompts((prev) => ({ ...prev, [agent]: editedPrompt }));
          setConfigured((prev) => ({ ...prev, [agent]: isPromptSet(editedPrompt) }));
          setMessage({ type: 'success', text: `${name} prompt saved!` });
        }
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to save' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  // Delete prompt (reset to empty)
  const handleDeletePrompt = async (agent: string) => {
    if (!confirm(`Remove default prompt for ${agentList.find((a) => a.agent === agent)?.displayName || agent}?`)) return;

    setSaving(true);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patch: agentPromptPatch(agent, null) }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.status === 'pending_approval') {
          setMessage({ type: 'success', text: 'Prompt removal submitted for approval.' });
        } else {
          setPrompts((prev) => {
            const next = { ...prev };
            delete next[agent];
            return next;
          });
          setConfigured((prev) => ({ ...prev, [agent]: false }));
          setMessage({ type: 'success', text: 'Prompt removed' });
        }
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to remove' });
    } finally {
      setSaving(false);
    }
  };

  // Add MCP
  const handleAddMcp = async () => {
    if (!newMcp.name.trim()) {
      setMessage({ type: 'error', text: 'MCP name is required' });
      return;
    }

    setSaving(true);
    try {
      const updatedMcps = [...mcpServers, newMcp];
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mcp_servers: updatedMcps }),
      });

      if (res.ok) {
        setMcpServers(updatedMcps);
        setShowAddMcp(false);
        setNewMcp({ name: '', type: 'custom', transport: 'stdio', enabled: true });
        setMessage({ type: 'success', text: 'MCP server added!' });
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.detail || 'Failed to add' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to add' });
    } finally {
      setSaving(false);
    }
  };

  // Delete MCP
  const handleDeleteMcp = async (index: number) => {
    const mcp = mcpServers[index];
    if (!confirm(`Remove MCP server "${mcp.name}"?`)) return;

    setSaving(true);
    try {
      const updatedMcps = mcpServers.filter((_, i) => i !== index);
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mcp_servers: updatedMcps }),
      });

      if (res.ok) {
        setMcpServers(updatedMcps);
        setMessage({ type: 'success', text: 'MCP server removed' });
      }
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.message || 'Failed to remove' });
    } finally {
      setSaving(false);
    }
  };

  // Toggle MCP enabled
  const handleToggleMcp = async (index: number) => {
    const updatedMcps = mcpServers.map((m, i) =>
      i === index ? { ...m, enabled: !m.enabled } : m
    );

    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${orgId}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mcp_servers: updatedMcps }),
      });

      if (res.ok) {
        setMcpServers(updatedMcps);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fieldClass =
    'w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]';
  const labelClass = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1';

  const pageHeader = (
    <PageHeader
      eyebrow="Organization"
      title="Defaults"
      subtitle="Set org-wide default prompts and MCP servers. Teams inherit these but can override."
    />
  );

  if (loading) {
    return (
      <RequireRole role="admin">
        <TeamPageShell header={pageHeader}>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-64 rounded-xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        </TeamPageShell>
      </RequireRole>
    );
  }

  // Blank defaults after a failed load would look like nothing is configured.
  if (loadError && agentList.length === 0) {
    return (
      <RequireRole role="admin">
        <TeamPageShell header={pageHeader}>
          <ErrorState title="Couldn't load org defaults" message={loadError} onRetry={loadOrgConfig} />
        </TeamPageShell>
      </RequireRole>
    );
  }

  return (
    <RequireRole role="admin">
      <TeamPageShell header={pageHeader}>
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
          <Chip active={activeTab === 'prompts'} onClick={() => setActiveTab('prompts')} className="inline-flex items-center gap-1.5">
            <MessageSquareText className="w-4 h-4" />
            Default Prompts ({agentList.length})
          </Chip>
          <Chip active={activeTab === 'mcps'} onClick={() => setActiveTab('mcps')} className="inline-flex items-center gap-1.5">
            <Server className="w-4 h-4" />
            Default MCPs ({mcpServers.length})
          </Chip>
        </div>

        {/* Prompts Tab */}
        {activeTab === 'prompts' && (
          <div className="space-y-4">
            {agentList.map(({ agent, displayName, description }) => {
              const isConfigured = configured[agent];
              const isExpanded = expandedAgent === agent;
              const isEditing = editingAgent === agent;

              return (
                <Panel key={agent}>
                  <div
                    className={`p-4 cursor-pointer ${listRowHoverClass}`}
                    onClick={() => setExpandedAgent(isExpanded ? null : agent)}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          <Bot className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14.5px] font-medium text-slate-900 dark:text-white">
                              {displayName}
                            </span>
                            {isConfigured ? (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100/55 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
                                Configured
                              </span>
                            ) : prompts[agent] ? (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                                System Default
                              </span>
                            ) : (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                                Not Set
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200 dark:border-slate-600 p-4 bg-slate-50 dark:bg-slate-900">
                      {isEditing ? (
                        <div className="space-y-4">
                          <div>
                            <label className={labelClass}>Default System Prompt</label>
                            <textarea
                              value={editedPrompt}
                              onChange={(e) => setEditedPrompt(e.target.value)}
                              rows={10}
                              className={`${fieldClass} font-mono`}
                              placeholder="Enter default system prompt for all teams..."
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <Button variant="ghost" onClick={() => setEditingAgent(null)}>
                              Cancel
                            </Button>
                            <Button variant="soft" onClick={() => handleSavePrompt(agent)} disabled={saving}>
                              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                              Save Default
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                              Default System Prompt
                            </label>
                            <div className="flex items-center gap-2">
                              {isConfigured && (
                                <Button
                                  variant="ghost"
                                  onClick={() => handleDeletePrompt(agent)}
                                  className="h-8 px-3 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Remove
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  setEditingAgent(agent);
                                  setEditedPrompt(prompts[agent] || '');
                                }}
                                className="h-8 px-3 text-xs"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                {isConfigured ? 'Edit' : 'Add'}
                              </Button>
                            </div>
                          </div>
                          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl p-3 font-mono text-sm text-slate-700 dark:text-slate-300 max-h-64 overflow-y-auto whitespace-pre-wrap break-words">
                            {prompts[agent] || (
                              <span className="text-slate-400 italic">No default prompt configured</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Panel>
              );
            })}
          </div>
        )}

        {/* MCPs Tab */}
        {activeTab === 'mcps' && (
          <div className="space-y-4">
            {/* Add MCP Button */}
            <button
              onClick={() => setShowAddMcp(true)}
              className="w-full p-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl text-sm font-bold text-slate-500 dark:text-slate-400 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Add Default MCP Server
            </button>

            {/* MCP List */}
            {mcpServers.length === 0 ? (
              <EmptyState
                title="No default MCP servers configured."
                description="Add MCP servers that all teams will inherit by default."
              />
            ) : (
              mcpServers.map((mcp, index) => (
                <Panel key={index} className={`p-4 ${mcp.enabled ? '' : 'opacity-60'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                        <Server className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900 dark:text-white">{mcp.name}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                            {mcp.type}
                          </span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                          {mcp.transport === 'http' ? mcp.url : mcp.command || 'stdio'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mcp.enabled}
                          onChange={() => handleToggleMcp(index)}
                          className="rounded accent-emerald-600"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400">Enabled</span>
                      </label>
                      <button
                        onClick={() => handleDeleteMcp(index)}
                        aria-label={`Remove ${mcp.name}`}
                        className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Panel>
              ))
            )}

            {/* Add MCP Modal */}
            {showAddMcp && (
              <div className="fixed inset-0 z-50 flex items-center justify-center">
                <div className="absolute inset-0 bg-slate-900/50" onClick={() => setShowAddMcp(false)} />
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Add Default MCP Server"
                  className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] max-w-lg w-full mx-4 p-6"
                >
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Add Default MCP Server</h3>
                  <div className="space-y-4">
                    <div>
                      <label className={labelClass}>Name</label>
                      <input
                        value={newMcp.name}
                        onChange={(e) => setNewMcp({ ...newMcp, name: e.target.value })}
                        placeholder="e.g. Slack, Datadog"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Type</label>
                      <select
                        value={newMcp.type}
                        onChange={(e) => setNewMcp({ ...newMcp, type: e.target.value })}
                        className={fieldClass}
                      >
                        <option value="slack">Slack</option>
                        <option value="datadog">Datadog</option>
                        <option value="github">GitHub</option>
                        <option value="kubernetes">Kubernetes</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Transport</label>
                      <select
                        value={newMcp.transport}
                        onChange={(e) => setNewMcp({ ...newMcp, transport: e.target.value })}
                        className={fieldClass}
                      >
                        <option value="stdio">stdio</option>
                        <option value="http">HTTP</option>
                      </select>
                    </div>
                    {newMcp.transport === 'http' && (
                      <div>
                        <label className={labelClass}>URL</label>
                        <input
                          value={newMcp.url || ''}
                          onChange={(e) => setNewMcp({ ...newMcp, url: e.target.value })}
                          placeholder="https://mcp.example.com"
                          className={fieldClass}
                        />
                      </div>
                    )}
                    {newMcp.transport === 'stdio' && (
                      <div>
                        <label className={labelClass}>Command</label>
                        <input
                          value={newMcp.command || ''}
                          onChange={(e) => setNewMcp({ ...newMcp, command: e.target.value })}
                          placeholder="e.g. npx mcp-server-slack"
                          className={fieldClass}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2 mt-6">
                    <Button variant="ghost" onClick={() => setShowAddMcp(false)}>
                      Cancel
                    </Button>
                    <Button variant="soft" onClick={handleAddMcp} disabled={saving}>
                      {saving ? 'Adding...' : 'Add MCP'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Info */}
        <Panel className="p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm text-slate-800 dark:text-slate-200 font-medium">
                About Organization Defaults
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                These are org-wide defaults that all teams inherit automatically. Teams can override
                these in their own settings. Changes here will propagate to teams that haven&apos;t
                customized their own values.
              </p>
            </div>
          </div>
        </Panel>
      </TeamPageShell>
    </RequireRole>
  );
}
