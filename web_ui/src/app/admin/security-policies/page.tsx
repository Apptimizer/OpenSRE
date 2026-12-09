'use client';

import { useEffect, useState, useCallback } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { 
  Shield, 
  Key, 
  Save,
  AlertTriangle,
  RefreshCcw
} from 'lucide-react';
import { TeamPageShell, PageHeader, Panel, Button, Skeleton } from '@/components/ui-flow';

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500';
const labelClass = 'block text-sm text-slate-600 dark:text-slate-400 mb-1';
const hintClass = 'text-xs text-slate-500 dark:text-slate-400 mt-1';
const checkRowClass =
  'flex items-center gap-3 cursor-pointer p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors';
const checkboxClass = 'h-4 w-4 shrink-0 rounded accent-[var(--apl-secondary-500)]';


export default function SecurityPoliciesPage() {
  const { identity, loading: identityLoading } = useIdentity();
  const [policies, setPolicies] = useState<any>(null);
  const [policiesLoading, setPoliciesLoading] = useState(false);
  const [policiesSaving, setPoliciesSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const orgId = identity?.org_id || defaultOrgId();
  const isAdmin = identity?.role === 'admin';

  // Load security policies
  const loadPolicies = useCallback(async () => {
    if (!isAdmin) return;
    setPoliciesLoading(true);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/security-policies`);
      if (res.ok) {
        setPolicies(await res.json());
      }
    } catch (e) {
      console.error('Failed to load policies', e);
    } finally {
      setPoliciesLoading(false);
    }
  }, [orgId, isAdmin]);

  // Save security policies
  const savePolicies = async () => {
    if (!policies) return;
    setPoliciesSaving(true);
    setSaveSuccess(false);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/security-policies`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(policies),
      });
      if (res.ok) {
        setPolicies(await res.json());
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      alert('Failed to save policies');
    } finally {
      setPoliciesSaving(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadPolicies();
    }
  }, [isAdmin, loadPolicies]);

  const header = (
    <PageHeader
      eyebrow="Organization"
      title="Security Policies"
      subtitle="Organization-wide security settings that cannot be overridden by teams."
      actions={
        isAdmin ? (
          <div className="flex flex-wrap items-center gap-3">
            {saveSuccess && (
              <span className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
                <Shield className="w-4 h-4" /> Saved
              </span>
            )}
            <Button variant="secondary" onClick={loadPolicies} disabled={policiesLoading} aria-label="Reload policies">
              <RefreshCcw className={`w-4 h-4 ${policiesLoading ? 'animate-spin' : ''}`} />
              Reload
            </Button>
            <Button variant="soft" onClick={savePolicies} disabled={policiesSaving || !policies}>
              <Save className="w-4 h-4" />
              {policiesSaving ? 'Saving...' : 'Save Policies'}
            </Button>
          </div>
        ) : undefined
      }
    />
  );

  const skeleton = (
    <div className="space-y-6">
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-48 w-full rounded-2xl" />
    </div>
  );

  if (identityLoading) {
    return <TeamPageShell header={header}>{skeleton}</TeamPageShell>;
  }

  if (!isAdmin) {
    return (
      <TeamPageShell header={header}>
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-900/20 p-6 text-center">
          <p className="text-rose-700 dark:text-rose-300">Admin access required</p>
        </div>
      </TeamPageShell>
    );
  }

  return (
    <TeamPageShell header={header}>
      {policiesLoading ? (
        skeleton
      ) : policies ? (
        <div className="space-y-6">
          {/* Token Policies */}
          <Panel className="p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Key className="w-5 h-5 text-slate-500" /> Token Policies
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>
                  Token Expiry (days)
                </label>
                <input
                  type="number"
                  value={policies.token_expiry_days || ''}
                  onChange={(e) => setPolicies({ ...policies, token_expiry_days: e.target.value ? parseInt(e.target.value) : null })}
                  placeholder="Never"
                  className={inputClass}
                />
                <p className={hintClass}>Leave empty for no expiration</p>
              </div>
              <div>
                <label className={labelClass}>
                  Warn Before (days)
                </label>
                <input
                  type="number"
                  value={policies.token_warn_before_days || ''}
                  onChange={(e) => setPolicies({ ...policies, token_warn_before_days: e.target.value ? parseInt(e.target.value) : null })}
                  placeholder="7"
                  className={inputClass}
                />
                <p className={hintClass}>Days before expiry to warn</p>
              </div>
              <div>
                <label className={labelClass}>
                  Revoke Inactive (days)
                </label>
                <input
                  type="number"
                  value={policies.token_revoke_inactive_days || ''}
                  onChange={(e) => setPolicies({ ...policies, token_revoke_inactive_days: e.target.value ? parseInt(e.target.value) : null })}
                  placeholder="Never"
                  className={inputClass}
                />
                <p className={hintClass}>Auto-revoke after inactivity</p>
              </div>
            </div>
          </Panel>

          {/* Guardrails */}
          <Panel className="p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-slate-500" /> Configuration Guardrails
            </h3>
            <div className="space-y-4">
              <div>
                <label className={labelClass}>
                  Locked Settings (teams cannot change)
                </label>
                <textarea
                  value={JSON.stringify(policies.locked_settings || [], null, 2)}
                  onChange={(e) => {
                    try {
                      setPolicies({ ...policies, locked_settings: JSON.parse(e.target.value) });
                    } catch {}
                  }}
                  rows={3}
                  placeholder='["model", "enabled_tools.aws"]'
                  className={`${inputClass} font-mono text-sm`}
                />
                <p className={hintClass}>JSON array of config paths that teams cannot override</p>
                <p className="text-xs text-slate-500">Example: [&quot;agents.planner.model&quot;]</p>
              </div>
              <div>
                <label className={labelClass}>
                  Max Values (upper limits)
                </label>
                <textarea
                  value={JSON.stringify(policies.max_values || {}, null, 2)}
                  onChange={(e) => {
                    try {
                      setPolicies({ ...policies, max_values: JSON.parse(e.target.value) });
                    } catch {}
                  }}
                  rows={3}
                  placeholder='{"max_turns": 200, "timeout_seconds": 300}'
                  className={`${inputClass} font-mono text-sm`}
                />
                <p className={hintClass}>JSON object with maximum allowed values</p>
                <p className="text-xs text-slate-500">Example: {'{'}&quot;max_turns&quot;: 200{'}'}</p>
              </div>
            </div>
          </Panel>

          {/* Change Policies */}
          <Panel className="p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-slate-500" /> Change Policies
            </h3>
            <div className="space-y-2">
              <label className={checkRowClass}>
                <input
                  type="checkbox"
                  checked={policies.require_approval_for_prompts || false}
                  onChange={(e) => setPolicies({ ...policies, require_approval_for_prompts: e.target.checked })}
                  className={checkboxClass}
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">Require approval for prompt changes</span>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Custom agent prompts must be approved before taking effect</p>
                </div>
              </label>
              <label className={checkRowClass}>
                <input
                  type="checkbox"
                  checked={policies.require_approval_for_tools || false}
                  onChange={(e) => setPolicies({ ...policies, require_approval_for_tools: e.target.checked })}
                  className={checkboxClass}
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">Require approval for tool enablement</span>
                  <p className="text-xs text-slate-500 dark:text-slate-400">New tool activations must be approved by an admin</p>
                </div>
              </label>
              <label className={checkRowClass}>
                <input
                  type="checkbox"
                  checked={policies.log_all_changes !== false}
                  onChange={(e) => setPolicies({ ...policies, log_all_changes: e.target.checked })}
                  className={checkboxClass}
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">Log all configuration changes</span>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Record all changes to the unified audit log</p>
                </div>
              </label>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-900/20 p-6 text-center">
          <p className="text-rose-700 dark:text-rose-300">Failed to load policies. Please try again.</p>
          <Button variant="secondary" onClick={loadPolicies} className="mt-4">
            Retry
          </Button>
        </div>
      )}
    </TeamPageShell>
  );
}
