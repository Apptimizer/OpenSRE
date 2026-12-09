'use client';

import { useEffect, useState, useCallback } from 'react';
import { RequireRole } from '@/components/RequireRole';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { useIdentity } from '@/lib/useIdentity';
import { RefreshCcw, Plus, X, ChevronRight, Settings, Key, Edit2 } from 'lucide-react';
import { responseError } from '@/lib/responseError';
import { Button, EmptyState, ErrorState, PageHeader, Panel, Skeleton, TeamPageShell } from '@/components/ui-flow';

// Types
interface OrgNode {
  org_id: string;
  node_id: string;
  parent_id: string | null;
  node_type: 'org' | 'team';
  name: string | null;
  created_at?: string;
  children?: OrgNode[];
}

// Tree building
function buildTree(nodes: OrgNode[]): OrgNode[] {
  const byId: Record<string, OrgNode> = {};
  for (const n of nodes) {
    byId[n.node_id] = { ...n, children: [] };
  }
  const roots: OrgNode[] = [];
  for (const n of nodes) {
    const parent = n.parent_id ? byId[n.parent_id] : null;
    if (parent) {
      parent.children!.push(byId[n.node_id]);
    } else {
      roots.push(byId[n.node_id]);
    }
  }
  const sortChildren = (node: OrgNode) => {
    node.children?.sort((a, b) => a.node_id.localeCompare(b.node_id));
    node.children?.forEach(sortChildren);
  };
  roots.forEach(sortChildren);
  return roots.sort((a, b) => a.node_id.localeCompare(b.node_id));
}

// Node type colors
const nodeColors = {
  org: { bg: 'bg-emerald-600', border: 'border-emerald-500', text: 'text-emerald-600' },
  team: { bg: 'bg-slate-500', border: 'border-slate-300 dark:border-slate-500', text: 'text-slate-600' },
};

// Tree Node Component
function TreeNodeComponent({ 
  node, 
  level = 0, 
  onSelect 
}: { 
  node: OrgNode; 
  level?: number; 
  onSelect: (node: OrgNode) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = (node.children?.length ?? 0) > 0;
  const colors = nodeColors[node.node_type] || nodeColors.team;

  return (
    <div className="relative">
      {/* Vertical line from parent */}
      {level > 0 && (
        <div className="absolute left-[-20px] top-0 w-[20px] h-[24px] border-l-2 border-b-2 border-slate-300 dark:border-slate-600 rounded-bl-lg" />
      )}
      
      {/* Node */}
      <div className="flex items-center gap-2 mb-2">
        {hasChildren && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-transform"
            style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
        {!hasChildren && <div className="w-5" />}
        
        <button
          onClick={() => onSelect(node)}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${colors.border} bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer min-w-0`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${colors.bg}`} />
          <span className="font-medium text-slate-900 dark:text-white text-sm truncate">
            {node.name || node.node_id}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${colors.bg} text-white`}>
            {node.node_type}
          </span>
        </button>
      </div>

      {/* Children */}
      {hasChildren && expanded && (
        <div className="ml-4 sm:ml-8 pl-4 border-l-2 border-slate-200 dark:border-slate-700">
          {node.children!.map((child) => (
            <TreeNodeComponent 
              key={child.node_id} 
              node={child} 
              level={level + 1} 
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Modal Component
function Modal({ 
  isOpen, 
  onClose, 
  title, 
  children 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  title: string; 
  children: React.ReactNode;
}) {
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] max-w-lg w-full mx-4 max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-600">
          <h3 className="font-semibold text-lg text-slate-900 dark:text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export default function OrgTreePage() {
  const { identity } = useIdentity();
  const [nodes, setNodes] = useState<OrgNode[]>([]);
  const [tree, setTree] = useState<OrgNode[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Selected node panel
  const [selectedNode, setSelectedNode] = useState<OrgNode | null>(null);
  
  // Modals
  const [addNodeOpen, setAddNodeOpen] = useState(false);
  const [editNodeOpen, setEditNodeOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [tokensOpen, setTokensOpen] = useState(false);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  
  // Form state
  const [newNodeId, setNewNodeId] = useState('');
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeParent, setNewNodeParent] = useState('');
  const [newNodeType, setNewNodeType] = useState<'team'>('team');
  
  // Edit form state
  const [editNodeName, setEditNodeName] = useState('');
  const [editNodeParent, setEditNodeParent] = useState('');
  
  // Config state
  const [effectiveConfig, setEffectiveConfig] = useState<Record<string, unknown> | null>(null);
  const [configPatch, setConfigPatch] = useState('{}');
  
  // Tokens state
  const [tokens, setTokens] = useState<{ token_id: string; revoked_at?: string }[]>([]);

  // Admin shared token has no org in the token; config-service sets org_id from DEFAULT_ORG_ID.
  const orgId = identity?.org_id || defaultOrgId();

  const loadNodes = useCallback(async () => {
    if (!orgId) return; // Wait for identity to load
    setLoading(true);
    setError(null);
    setLoadError(null);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes`, { cache: 'no-store' });
      if (!res.ok) throw await responseError(res);
      const data = await res.json();
      setNodes(data);
      const built = buildTree(data);
      setTree(built);
      // Default to the root so the details panel is never empty.
      setSelectedNode((prev) => prev ?? built[0] ?? null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    if (orgId) {
      loadNodes();
    }
  }, [orgId, loadNodes]);

  // Handle node selection
  const handleNodeSelect = (node: OrgNode) => {
    setSelectedNode(node);
  };

  // Create node
  const handleCreateNode = async () => {
    if (!orgId) {
      alert('Organization is not loaded yet. Refresh and sign in again (admin token needs DEFAULT_ORG_ID).');
      return;
    }
    if (!newNodeId.trim()) {
      alert('Node ID is required');
      return;
    }
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          node_id: newNodeId.trim(),
          parent_id: newNodeParent || null,
          node_type: newNodeType,
          name: newNodeName.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      setAddNodeOpen(false);
      setNewNodeId('');
      setNewNodeName('');
      setNewNodeParent('');
      await loadNodes();
    } catch (e) {
      alert(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Open add node modal with parent pre-selected
  const openAddNodeWithParent = (parentId: string) => {
    setNewNodeParent(parentId);
    setAddNodeOpen(true);
  };

  // Open edit modal
  const openEditNode = () => {
    if (!selectedNode) return;
    setEditNodeName(selectedNode.name || '');
    setEditNodeParent(selectedNode.parent_id || '');
    setEditNodeOpen(true);
  };

  // Save edit
  const handleSaveEdit = async () => {
    if (!selectedNode || !orgId) return;
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/nodes/${selectedNode.node_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editNodeName.trim() || null,
          parent_id: editNodeParent || null,
        }),
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      setEditNodeOpen(false);
      setSelectedNode(null);
      await loadNodes();
    } catch (e) {
      alert(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Load config
  const loadConfig = async () => {
    if (!selectedNode || !orgId) return;
    try {
      const [effRes, rawRes] = await Promise.all([
        apiFetch(`/api/admin/orgs/${orgId}/config/${selectedNode.node_id}/effective`, { cache: 'no-store' }),
        apiFetch(`/api/admin/orgs/${orgId}/config/${selectedNode.node_id}/raw`, { cache: 'no-store' }),
      ]);
      if (effRes.ok) {
        const effData = await effRes.json();
        setEffectiveConfig(effData.effective_config || effData);
      }
      if (rawRes.ok) {
        const rawData = await rawRes.json();
        // rawData contains the local config for this node
        setConfigPatch(JSON.stringify(rawData.config || {}, null, 2));
      }
    } catch (e) {
      console.error('Failed to load config:', e);
      alert('Failed to load configuration');
    }
  };

  // Save config
  const saveConfig = async () => {
    if (!selectedNode || !orgId) return;
    try {
      // Parse the JSON from the textarea
      const parsedConfig = JSON.parse(configPatch);

      const res = await apiFetch(`/api/admin/orgs/${orgId}/config/${selectedNode.node_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: parsedConfig,
          reason: 'Updated via org tree UI'
        }),
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error);
      }

      alert('Configuration saved successfully!');
      setConfigOpen(false);
      // Reload the config to show updated values
      await loadConfig();
    } catch (e) {
      console.error('Failed to save config:', e);
      alert(`Failed to save configuration: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Load tokens
  const loadTokens = async (teamNodeId: string) => {
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/teams/${teamNodeId}/tokens`, { cache: 'no-store' });
      if (res.ok) {
        setTokens(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Issue token
  const issueToken = async () => {
    if (!selectedNode || selectedNode.node_type !== 'team') return;
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/teams/${selectedNode.node_id}/tokens`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      const data = await res.json();
      setIssuedToken(data.token);
      await loadTokens(selectedNode.node_id);
    } catch (e) {
      alert(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Revoke token
  const revokeToken = async (tokenId: string) => {
    if (!selectedNode || !confirm(`Revoke token ${tokenId}?`)) return;
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/teams/${selectedNode.node_id}/tokens/${tokenId}/revoke`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      await loadTokens(selectedNode.node_id);
    } catch (e) {
      alert(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <RequireRole role="admin" fallbackHref="/">
      <TeamPageShell
        header={
          <PageHeader
            eyebrow="Organization"
            title="Org Tree"
            subtitle={`Manage teams and hierarchy for ${orgId}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="soft" onClick={() => { setNewNodeParent(''); setAddNodeOpen(true); }}>
                  <Plus className="w-4 h-4" /> Add Node
                </Button>
                <Button variant="secondary" onClick={loadNodes} disabled={loading}>
                  <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </Button>
              </div>
            }
          />
        }
      >
        {(error || (loadError && tree.length > 0)) && (
          <div role="alert" className="text-sm text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-500 rounded-xl p-4 break-words">
            {error || `Refresh failed: ${loadError}`}
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-600" />
            <span className="text-slate-600 dark:text-slate-400">Organization</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-500" />
            <span className="text-slate-600 dark:text-slate-400">Unit (Group)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-slate-500" />
            <span className="text-slate-600 dark:text-slate-400">Team</span>
          </div>
        </div>

        {/* Main content - Tree + Details */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tree */}
          <Panel className="lg:col-span-2 p-4 sm:p-6 overflow-x-auto">
            {tree.length === 0 ? (
              loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-56 rounded-xl" />
                  <Skeleton className="h-10 w-48 ml-8 rounded-xl" />
                  <Skeleton className="h-10 w-48 ml-8 rounded-xl" />
                </div>
              ) : loadError ? (
                <ErrorState title="Couldn't load the org tree" message={loadError} onRetry={loadNodes} />
              ) : (
                <EmptyState title="No nodes found" description="Create your first node!" />
              )
            ) : (
              <div className="space-y-2">
                {tree.map((root) => (
                  <TreeNodeComponent key={root.node_id} node={root} onSelect={handleNodeSelect} />
                ))}
              </div>
            )}
          </Panel>

          {/* Details Panel */}
          <Panel className="p-4 sm:p-6">
            {selectedNode ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-lg text-slate-900 dark:text-white break-all">
                    {selectedNode.name || selectedNode.node_id}
                  </h3>
                  <span className={`text-xs px-2 py-1 rounded-full ${nodeColors[selectedNode.node_type].bg} text-white`}>
                    {selectedNode.node_type}
                  </span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">Node ID</span>
                    <span className="font-mono text-slate-900 dark:text-white break-all text-right">{selectedNode.node_id}</span>
                  </div>
                  <div className="flex justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">Parent</span>
                    <span className="font-mono text-slate-900 dark:text-white break-all text-right">{selectedNode.parent_id || '(root)'}</span>
                  </div>
                  {selectedNode.created_at && (
                    <div className="flex justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-700">
                      <span className="text-slate-500 dark:text-slate-400">Created</span>
                      <span className="text-slate-900 dark:text-white">
                        {new Date(selectedNode.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 [&>button]:justify-center">
                  <Button
                    variant="soft"
                    onClick={() => openAddNodeWithParent(selectedNode.node_id)}
                  >
                    <Plus className="w-4 h-4" /> Add Child
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={openEditNode}
                  >
                    <Edit2 className="w-4 h-4" /> Edit
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => { loadConfig(); setConfigOpen(true); }}
                  >
                    <Settings className="w-4 h-4" /> Config
                  </Button>
                  {selectedNode.node_type === 'team' && (
                    <Button
                      variant="secondary"
                      onClick={() => { loadTokens(selectedNode.node_id); setTokensOpen(true); }}
                    >
                      <Key className="w-4 h-4" /> Tokens
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
                Click a node to see details
              </div>
            )}
          </Panel>
        </div>

        {/* Add Node Modal */}
        <Modal isOpen={addNodeOpen} onClose={() => setAddNodeOpen(false)} title="Add New Node">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Node ID</label>
              <input
                value={newNodeId}
                onChange={(e) => setNewNodeId(e.target.value)}
                placeholder="e.g. platform-sre"
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Display Name</label>
              <input
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                placeholder="e.g. Platform SRE Team"
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Parent Node</label>
              <select
                value={newNodeParent}
                onChange={(e) => setNewNodeParent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
              >
                <option value="">(root — auto, or top-level)</option>
                {nodes.map((n) => (
                  <option key={n.node_id} value={n.node_id}>
                    {n.node_id} ({n.node_type})
                  </option>
                ))}
              </select>
            </div>
            {/* Node type is always 'team' (removed unit concept) */}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                onClick={() => setAddNodeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="soft"
                onClick={handleCreateNode}
              >
                Create Node
              </Button>
            </div>
          </div>
        </Modal>

        {/* Edit Node Modal */}
        <Modal isOpen={editNodeOpen} onClose={() => setEditNodeOpen(false)} title="Edit Node">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Node ID (read-only)</label>
              <input
                value={selectedNode?.node_id || ''}
                disabled
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] opacity-60"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Display Name</label>
              <input
                value={editNodeName}
                onChange={(e) => setEditNodeName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Parent Node</label>
              <select
                value={editNodeParent}
                onChange={(e) => setEditNodeParent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
              >
                <option value="">(root - no parent)</option>
                {nodes.filter(n => n.node_id !== selectedNode?.node_id).map((n) => (
                  <option key={n.node_id} value={n.node_id}>
                    {n.node_id} ({n.node_type})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                onClick={() => setEditNodeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="soft"
                onClick={handleSaveEdit}
              >
                Save Changes
              </Button>
            </div>
          </div>
        </Modal>

        {/* Config Modal */}
        <Modal isOpen={configOpen} onClose={() => setConfigOpen(false)} title={`Config: ${selectedNode?.node_id}`}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Effective Config (inherited)</label>
              <pre className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl overflow-auto max-h-40 border border-slate-200 dark:border-slate-600">
                {effectiveConfig ? JSON.stringify(effectiveConfig, null, 2) : 'Loading...'}
        </pre>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Local Config (JSON)</label>
              <textarea
                value={configPatch}
                onChange={(e) => setConfigPatch(e.target.value)}
                rows={6}
                className="w-full px-3 py-2 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-900 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] font-mono text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                onClick={() => setConfigOpen(false)}
              >
                Close
              </Button>
              <Button
                variant="soft"
                onClick={saveConfig}
              >
                Save Config
              </Button>
            </div>
          </div>
        </Modal>

        {/* Tokens Modal */}
        <Modal isOpen={tokensOpen} onClose={() => setTokensOpen(false)} title={`Tokens: ${selectedNode?.node_id}`}>
          <div className="space-y-4">
            <Button
              variant="soft"
              className="w-full justify-center"
              onClick={issueToken}
            >
              Issue New Token
            </Button>
            
            {tokens.length === 0 ? (
              <div className="text-center py-6 text-slate-500 dark:text-slate-400 text-sm">
                No tokens issued for this team
              </div>
            ) : (
              <div className="space-y-2">
                {tokens.map((t) => (
                  <div key={t.token_id} className="flex items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl">
                    <div>
                      <div className="font-mono text-xs text-slate-900 dark:text-white break-all">{t.token_id}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t.revoked_at ? `Revoked: ${new Date(t.revoked_at).toLocaleDateString()}` : 'Active'}
                      </div>
                    </div>
                    {!t.revoked_at && (
                      <Button
                        variant="ghost"
                        onClick={() => revokeToken(t.token_id)}
                        className="h-8 px-3 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>

        {/* Issued Token Modal */}
        <Modal isOpen={!!issuedToken} onClose={() => setIssuedToken(null)} title="Token Issued">
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
            Copy this token now — it won&apos;t be shown again.
          </p>
          <div className="relative">
            <pre className="p-3 pr-16 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-mono break-all whitespace-pre-wrap select-all border border-slate-200 dark:border-slate-600">
              {issuedToken}
            </pre>
            <button
              onClick={() => {
                if (issuedToken) {
                  navigator.clipboard.writeText(issuedToken);
                }
              }}
              className="absolute top-2 right-2 px-2 py-1 text-xs font-bold rounded-lg bg-emerald-100 text-emerald-600 hover:bg-emerald-200/60 dark:bg-emerald-500/20 dark:text-emerald-300"
            >
              Copy
            </button>
          </div>
          <div className="flex justify-end mt-4">
            <Button
              variant="soft"
              onClick={() => setIssuedToken(null)}
            >
              Done
            </Button>
          </div>
        </Modal>
      </TeamPageShell>
    </RequireRole>
  );
}
