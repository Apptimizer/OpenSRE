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
  RefreshCcw,
  X,
  Plus
} from 'lucide-react';
import { canEditAsRows, limitsToRows, rowsToLimits, type LimitRow } from '@/lib/limitsRows';
import { TeamPageShell, PageHeader, Panel, Button, Skeleton, chipClass } from '@/components/ui-flow';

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
  const [policiesLoading, setPoliciesLoading] = useState(true);
  const [policiesSaving, setPoliciesSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [pathError, setPathError] = useState<string | null>(null);
  const [limitRows, setLimitRows] = useState<LimitRow[]>([]);
  const [limitsJsonMode, setLimitsJsonMode] = useState(false);
  const [limitsJson, setLimitsJson] = useState('{}');
  const [limitsError, setLimitsError] = useState<string | null>(null);

  // Policies from the server: reset the guardrail editors to match them.
  const applyPolicies = useCallback((p: typeof policies) => {
    setPolicies(p);
    const max = p?.max_values || {};
    const rowsOk = canEditAsRows(max);
    setLimitsJsonMode(!rowsOk);
    setLimitRows(rowsOk ? limitsToRows(max) : []);
    setLimitsJson(JSON.stringify(max, null, 2));
    setLimitsError(null);
  }, []);

  const orgId = identity?.org_id || defaultOrgId();
  const isAdmin = identity?.role === 'admin';

  // Load security policies
  const loadPolicies = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/security-policies`);
      if (res.ok) {
        applyPolicies(await res.json());
      }
    } catch (e) {
      console.error('Failed to load policies', e);
    } finally {
      setPoliciesLoading(false);
    }
  }, [orgId, isAdmin, applyPolicies]);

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
        applyPolicies(await res.json());
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      alert('Failed to save policies');
    } finally {
      setPoliciesSaving(false);
    }
  };

  const lockedPaths: unknown[] = Array.isArray(policies?.locked_settings) ? policies.locked_settings : [];

  const addPath = () => {
    const path = newPath.trim();
    if (!path) return;
    if (lockedPaths.map(String).includes(path)) {
      setPathError(`"${path}" is already locked.`);
      return;
    }
    setPolicies({ ...policies, locked_settings: [...lockedPaths, path] });
    setNewPath('');
    setPathError(null);
  };

  const updateLimitRows = (rows: LimitRow[]) => {
    setLimitRows(rows);
    const result = rowsToLimits(rows);
    if (result.error !== undefined) {
      setLimitsError(result.error);
    } else {
      setLimitsError(null);
      setPolicies({ ...policies, max_values: result.value });
    }
  };

  const updateLimitsJson = (text: string) => {
    setLimitsJson(text);
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setLimitsError('Limits must be a JSON object, for example {"max_turns": 200}.');
        return;
      }
      setLimitsError(null);
      setPolicies({ ...policies, max_values: parsed });
    } catch {
      setLimitsError('This is not valid JSON yet. Fix it before saving.');
    }
  };

  const limitsAsRowsOk = !limitsError && canEditAsRows(policies?.max_values || {});
  const toggleLimitsMode = () => {
    if (limitsJsonMode) {
      if (!limitsAsRowsOk) return;
      setLimitRows(limitsToRows(policies?.max_values || {}));
      setLimitsJsonMode(false);
    } else {
      setLimitsJson(JSON.stringify(policies?.max_values || {}, null, 2));
      setLimitsJsonMode(true);
    }
  };

  const reloadPolicies = () => {
    setPoliciesLoading(true);
    loadPolicies();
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
            <Button variant="secondary" onClick={reloadPolicies} disabled={policiesLoading} aria-label="Reload policies">
              <RefreshCcw className={`w-4 h-4 ${policiesLoading ? 'animate-spin' : ''}`} />
              Reload
            </Button>
            <Button variant="soft" onClick={savePolicies} disabled={policiesSaving || !policies || !!limitsError}>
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
            <div className="space-y-6">
              <div>
                <label htmlFor="locked-path-input" className={labelClass}>
                  Locked Settings (teams cannot change)
                </label>
                {lockedPaths.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
                    No locked paths. Every setting can be changed by teams.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2 mb-3">
                    {lockedPaths.map((p, i) => (
                      <li key={`${String(p)}-${i}`} className={`${chipClass(true)} gap-1 pr-1 max-w-full`}>
                        <span className="font-mono text-xs truncate">{String(p)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${String(p)}`}
                          onClick={() =>
                            setPolicies({ ...policies, locked_settings: lockedPaths.filter((_, j) => j !== i) })
                          }
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-emerald-200/60 dark:hover:bg-emerald-500/30"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    id="locked-path-input"
                    type="text"
                    value={newPath}
                    onChange={(e) => {
                      setNewPath(e.target.value);
                      setPathError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPath();
                      }
                    }}
                    placeholder="agents.planner.model"
                    className={`${inputClass} font-mono text-sm min-w-0`}
                  />
                  <Button variant="secondary" onClick={addPath} disabled={!newPath.trim()}>
                    <Plus className="w-4 h-4" />
                    Add
                  </Button>
                </div>
                {pathError ? (
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-1">{pathError}</p>
                ) : (
                  <p className={hintClass}>Config paths that teams cannot override</p>
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Max Values (upper limits)</span>
                  <button
                    type="button"
                    onClick={toggleLimitsMode}
                    disabled={limitsJsonMode ? !limitsAsRowsOk : !!limitsError}
                    title={limitsJsonMode && !limitsAsRowsOk ? 'Nested or typed values can only be edited as JSON' : undefined}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:underline disabled:text-slate-400 disabled:no-underline disabled:cursor-not-allowed"
                  >
                    {limitsJsonMode ? 'Edit as rows' : 'Edit as JSON'}
                  </button>
                </div>
                {limitsJsonMode ? (
                  <textarea
                    aria-label="Max values JSON"
                    value={limitsJson}
                    onChange={(e) => updateLimitsJson(e.target.value)}
                    rows={4}
                    className={`${inputClass} font-mono text-sm`}
                  />
                ) : (
                  <div className="space-y-2">
                    {limitRows.length === 0 && (
                      <p className="text-sm text-slate-500 dark:text-slate-400">No limits set.</p>
                    )}
                    {limitRows.map((row, i) => (
                      <div key={i} className="flex gap-2">
                        <input
                          type="text"
                          aria-label={`Limit ${i + 1} name`}
                          value={row.key}
                          onChange={(e) =>
                            updateLimitRows(limitRows.map((r, j) => (j === i ? { ...r, key: e.target.value } : r)))
                          }
                          placeholder="max_turns"
                          className={`${inputClass} font-mono text-sm min-w-0`}
                        />
                        <input
                          type="text"
                          aria-label={`Limit ${i + 1} value`}
                          value={row.value}
                          onChange={(e) =>
                            updateLimitRows(limitRows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))
                          }
                          placeholder="200"
                          className={`${inputClass} font-mono text-sm min-w-0`}
                        />
                        <Button
                          variant="ghost"
                          className="px-3 shrink-0"
                          aria-label={`Remove limit ${row.key || i + 1}`}
                          onClick={() => updateLimitRows(limitRows.filter((_, j) => j !== i))}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                    <Button variant="ghost" onClick={() => setLimitRows([...limitRows, { key: '', value: '' }])}>
                      <Plus className="w-4 h-4" />
                      Add limit
                    </Button>
                  </div>
                )}
                {limitsError ? (
                  <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 mt-1">{limitsError}</p>
                ) : (
                  <p className={hintClass}>Numbers save as numbers, true or false as booleans, anything else as text</p>
                )}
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
          <Button variant="secondary" onClick={reloadPolicies} className="mt-4">
            Retry
          </Button>
        </div>
      )}
    </TeamPageShell>
  );
}
