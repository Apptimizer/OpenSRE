'use client';

import { useEffect, useState, useCallback } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import { apiFetch } from '@/lib/apiClient';
import { defaultOrgId } from '@/lib/defaultOrgId';
import { 
  Shield, 
  Save, 
  TestTube, 
  CheckCircle,
  XCircle,
  Info,
  Chrome,
  Building2,
  Lock
} from 'lucide-react';
import { responseError } from '@/lib/responseError';
import { TeamPageShell, PageHeader, Panel, Button, ErrorState, Skeleton } from '@/components/ui-flow';

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500';
const labelClass = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1';
const hintClass = 'text-xs text-slate-500 dark:text-slate-400 mt-1';
const sectionTitleClass = 'text-lg font-semibold text-slate-900 dark:text-white';


interface SSOConfig {
  org_id: string;
  enabled: boolean;
  provider_type: string;
  provider_name: string | null;
  issuer: string | null;
  client_id: string | null;
  has_client_secret: boolean;
  scopes: string | null;
  tenant_id: string | null;
  email_claim: string | null;
  name_claim: string | null;
  groups_claim: string | null;
  admin_group: string | null;
  allowed_domains: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

const PROVIDER_PRESETS: Record<string, { name: string; icon: any; color: string; issuer?: string; scopes?: string }> = {
  google: {
    name: 'Google Workspace',
    icon: Chrome,
    color: 'text-slate-500',
    issuer: 'https://accounts.google.com',
    scopes: 'openid email profile',
  },
  azure: {
    name: 'Microsoft Entra ID',
    icon: Building2,
    color: 'text-slate-500',
    scopes: 'openid email profile',
  },
  okta: {
    name: 'Okta',
    icon: Lock,
    color: 'text-slate-500',
    scopes: 'openid email profile',
  },
  oidc: {
    name: 'Custom OIDC',
    icon: Shield,
    color: 'text-slate-500',
    scopes: 'openid email profile',
  },
};

export default function SSOSettingsPage() {
  const { identity, loading: identityLoading } = useIdentity();
  const [config, setConfig] = useState<SSOConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Form state
  const [enabled, setEnabled] = useState(false);
  const [providerType, setProviderType] = useState('oidc');
  const [providerName, setProviderName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [clientId, setClientId] = useState('');
  const [scopes, setScopes] = useState('openid email profile');
  const [tenantId, setTenantId] = useState('');
  const [adminGroup, setAdminGroup] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('');

  const orgId = identity?.org_id || defaultOrgId();
  const isAdmin = identity?.role === 'admin';

  const loadConfig = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/sso-config`);
      // 404 = SSO not configured yet (blank form is correct); anything else is a failed load.
      if (!res.ok && res.status !== 404) throw await responseError(res);
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
        // Populate form
        setEnabled(data.enabled || false);
        setProviderType(data.provider_type || 'oidc');
        setProviderName(data.provider_name || '');
        setIssuer(data.issuer || '');
        setClientId(data.client_id || '');
        setScopes(data.scopes || 'openid email profile');
        setTenantId(data.tenant_id || '');
        setAdminGroup(data.admin_group || '');
        setAllowedDomains(data.allowed_domains || '');
      }
    } catch (e) {
      console.error('Failed to load SSO config', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadConfig();
    }
  }, [isAdmin, loadConfig]);

  const handleProviderChange = (type: string) => {
    setProviderType(type);
    const preset = PROVIDER_PRESETS[type];
    if (preset) {
      setProviderName(preset.name);
      if (preset.issuer) setIssuer(preset.issuer);
      if (preset.scopes) setScopes(preset.scopes);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setTestResult(null);
    try {
      const body: any = {
        enabled,
        provider_type: providerType,
        provider_name: providerName || PROVIDER_PRESETS[providerType]?.name,
        issuer,
        client_id: clientId,
        scopes,
        admin_group: adminGroup || null,
        allowed_domains: allowedDomains || null,
      };
      
      if (providerType === 'azure') {
        body.tenant_id = tenantId;
      }

      const res = await apiFetch(`/api/admin/orgs/${orgId}/sso-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        setConfig(data);
        setTestResult({ success: true, message: 'SSO configuration saved!' });
      } else {
        const err = await res.json();
        setTestResult({ success: false, message: err.detail || 'Failed to save' });
      }
    } catch (e: any) {
      setTestResult({ success: false, message: e?.message || 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiFetch(`/api/admin/orgs/${orgId}/sso-config/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issuer }),
      });

      const data = await res.json();
      setTestResult({
        success: data.success,
        message: data.message,
      });
    } catch (e: any) {
      setTestResult({ success: false, message: e?.message || 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  const header = (
    <PageHeader
      eyebrow="Organization"
      title="SSO"
      subtitle="Configure SSO to allow your organization to sign in with your identity provider."
    />
  );

  if (identityLoading || loading) {
    return (
      <TeamPageShell header={header}>
        <div className="space-y-6">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </TeamPageShell>
    );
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

  // A blank form after a failed load would look like SSO is off; never let the admin save over it.
  if (loadError && !config) {
    return (
      <TeamPageShell header={header}>
        <ErrorState title="Couldn't load SSO settings" message={loadError} onRetry={loadConfig} />
      </TeamPageShell>
    );
  }

  return (
    <TeamPageShell header={header}>
      <div className="space-y-6">
        {/* Enable Toggle */}
        <Panel className="p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className={sectionTitleClass}>Enable SSO</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                When enabled, users can sign in with your identity provider.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="Enable SSO"
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </Panel>

        {/* Provider + configuration only while SSO is on; form state stays in memory either way */}
        {enabled && (
        <>
        {/* Provider Selection */}
        <Panel className="p-6">
          <h2 className={`${sectionTitleClass} mb-4`}>Identity Provider</h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(PROVIDER_PRESETS).map(([key, preset]) => {
              const Icon = preset.icon;
              const isSelected = providerType === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleProviderChange(key)}
                  className={`p-4 rounded-xl border-2 transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500'
                  }`}
                >
                  <Icon className={`w-6 h-6 mx-auto mb-2 ${isSelected ? 'text-emerald-600 dark:text-emerald-300' : preset.color}`} />
                  <div className="text-xs font-medium text-center text-slate-900 dark:text-white">
                    {preset.name}
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Configuration Form */}
        <Panel className="p-6 space-y-4">
          <h2 className={sectionTitleClass}>Configuration</h2>

          {/* Azure-specific: Tenant ID */}
          {providerType === 'azure' && (
            <div>
              <label className={labelClass}>
                Tenant ID <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                placeholder="your-tenant-id or common"
                className={inputClass}
              />
              <p className={hintClass}>
                Find this in Azure Portal → Entra ID → Overview
              </p>
            </div>
          )}

          {/* Generic OIDC: Issuer URL */}
          {(providerType === 'oidc' || providerType === 'okta') && (
            <div>
              <label className={labelClass}>
                Issuer URL <span className="text-rose-600">*</span>
              </label>
              <input
                type="url"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="https://your-idp.com"
                className={inputClass}
              />
              <p className={hintClass}>
                The OIDC issuer URL (must have /.well-known/openid-configuration)
              </p>
            </div>
          )}

          {/* Client ID */}
          <div>
            <label className={labelClass}>
              Client ID <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="Your OAuth client ID"
              className={inputClass}
            />
          </div>

          {/* Client secret (env-only) */}
          <div>
            <label className={labelClass}>
              Client Secret
            </label>
            {config?.has_client_secret ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">SSO_CLIENT_SECRET detected on config-service</p>
            ) : (
              <Panel className="p-4 !bg-amber-50 dark:!bg-amber-500/10 border border-amber-200 dark:border-amber-500/40">
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  <span className="font-semibold">SSO_CLIENT_SECRET not detected.</span> Set it on config-service (not in this form).
                </p>
              </Panel>
            )}
          </div>

          {/* Admin Group */}
          <div>
            <label className={labelClass}>
              Admin Group (optional)
            </label>
            <input
              type="text"
              value={adminGroup}
              onChange={(e) => setAdminGroup(e.target.value)}
              placeholder="e.g., opensre-admins"
              className={inputClass}
            />
            <p className={hintClass}>
              Users in this group will get admin role
            </p>
          </div>

          {/* Allowed Domains */}
          <div>
            <label className={labelClass}>
              Allowed Email Domains (optional)
            </label>
            <input
              type="text"
              value={allowedDomains}
              onChange={(e) => setAllowedDomains(e.target.value)}
              placeholder="e.g., company.com,subsidiary.com"
              className={inputClass}
            />
            <p className={hintClass}>
              Comma-separated list of allowed email domains
            </p>
          </div>
        </Panel>
        </>
        )}

        {/* Test Result */}
        {testResult && (
          <div className={`p-4 rounded-xl flex items-start gap-3 border ${
            testResult.success
              ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
              : 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-500/40'
          }`}>
            {testResult.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            )}
            <span className={`text-sm ${testResult.success ? 'text-green-700 dark:text-green-400' : 'text-rose-700 dark:text-rose-300'}`}>
              {testResult.message}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {enabled ? (
            <Button onClick={handleTest} disabled={testing || !issuer}>
              <TestTube className={`w-4 h-4 ${testing ? 'animate-pulse' : ''}`} />
              {testing ? 'Testing...' : 'Test Connection'}
            </Button>
          ) : <span />}

          {/* Off with nothing saved: nothing to save. Off with a saved setup: Save persists the switch-off. */}
          {(enabled || clientId) && (
            <Button variant="soft" onClick={handleSave} disabled={saving || !clientId}>
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </Button>
          )}
        </div>

        {/* Info */}
        {enabled && (
        <Panel className="p-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-slate-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-slate-800 dark:text-slate-200 font-medium">
                After enabling SSO
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Your organization members will see a "Sign in with {PROVIDER_PRESETS[providerType]?.name}" button on the login page.
                Token-based login will still work for service accounts and API access.
              </p>
            </div>
          </div>
        </Panel>
        )}
      </div>
    </TeamPageShell>
  );
}
