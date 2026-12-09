'use client';

import { useEffect, useState } from 'react';
import { useIdentity } from '@/lib/useIdentity';
import {
  LayoutTemplate,
  Search,
  Star,
  Users,
  Loader2,
  XCircle,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import { responseError } from '@/lib/responseError';
import { Button, EmptyState, ErrorState, PageHeader, Panel, Skeleton, TeamPageShell, listRowHoverClass } from '@/components/ui-flow';

interface Template {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  icon_url?: string;
  example_scenarios: string[];
  required_mcps: string[];
  usage_count: number;
  avg_rating?: number;
  version: string;
}

interface TemplateDetail extends Template {
  detailed_description?: string;
  template_json: any;
  demo_video_url?: string;
  required_tools: string[];
}

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'incident-response', label: 'Incident Response' },
  { value: 'ci-cd', label: 'CI/CD' },
  { value: 'finops', label: 'FinOps' },
  { value: 'coding', label: 'Coding' },
  { value: 'data', label: 'Data' },
  { value: 'observability', label: 'Observability' },
  { value: 'reliability', label: 'Reliability' },
  { value: 'demo', label: 'Demo' },
];


export default function AdminTemplatesPage() {
  const { identity } = useIdentity();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateDetail | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load templates
  useEffect(() => {
    loadTemplates();
  }, [selectedCategory, searchQuery]);

  const loadTemplates = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('category', selectedCategory);
      if (searchQuery) params.set('search', searchQuery);

      const res = await apiFetch(`/api/admin/templates?${params.toString()}`);
      if (!res.ok) throw await responseError(res);
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch (e) {
      console.error('Failed to load templates:', e);
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async (templateId: string) => {
    try {
      const res = await apiFetch(`/api/admin/templates/${templateId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedTemplate(data);
        setShowPreview(true);
      }
    } catch (e) {
      console.error('Failed to load template details:', e);
    }
  };

  const handleApply = async (templateId: string) => {
    if (!confirm('Apply this template to your organization? This will update the org-level agent configuration that all teams inherit from.')) {
      return;
    }

    setApplying(true);
    setMessage(null);

    try {
      const res = await apiFetch(`/api/admin/templates/${templateId}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await res.json();

      if (res.ok) {
        setMessage({
          type: 'success',
          text: `Template applied successfully to organization! All teams will inherit this configuration.`,
        });
        setShowPreview(false);
        // Reload page after 2 seconds to show updated config
        setTimeout(() => window.location.reload(), 2000);
      } else {
        setMessage({
          type: 'error',
          text: data.error || 'Failed to apply template',
        });
      }
    } catch (e: any) {
      setMessage({
        type: 'error',
        text: e?.message || 'Failed to apply template',
      });
    } finally {
      setApplying(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3 rounded-xl bg-white text-sm text-slate-700 placeholder-slate-400 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--apl-neutral-500)] dark:bg-slate-800 dark:text-white dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]';

  return (
    <TeamPageShell
      header={
        <PageHeader
          eyebrow="Organization"
          title="Templates"
          subtitle="Browse pre-configured agent systems optimized for specific use cases."
        />
      }
    >
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className={`${inputClass} sm:w-56`}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400'
              : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-900/20 dark:border-rose-500 dark:text-rose-400'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 mt-0.5 shrink-0" />
          )}
          <p className="text-sm">{message.text}</p>
        </div>
      )}

      {/* Templates Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : loadError && templates.length === 0 ? (
        <ErrorState title="Couldn't load templates" message={loadError} onRetry={loadTemplates} />
      ) : templates.length === 0 ? (
        <EmptyState
          title={searchQuery || selectedCategory ? 'No templates found' : 'No templates yet'}
          description={
            searchQuery || selectedCategory
              ? 'Try a different search or category.'
              : 'Templates published to the marketplace will appear here.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <Panel
              key={template.id}
              onClick={() => handlePreview(template.id)}
              className={`p-6 cursor-pointer ${listRowHoverClass}`}
            >
              {/* Category Badge */}
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                  <LayoutTemplate className="w-5 h-5" />
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  {template.category}
                </span>
              </div>

              {/* Title */}
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-2">
                {template.name}
              </h3>

              {/* Description */}
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 line-clamp-3">
                {template.description}
              </p>

              {/* Stats */}
              <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mb-4">
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {template.usage_count} teams
                </div>
                {template.avg_rating && (
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                    {template.avg_rating.toFixed(1)}
                  </div>
                )}
                <div className="ml-auto text-slate-400">v{template.version}</div>
              </div>

              {/* Required MCPs */}
              {template.required_mcps.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {template.required_mcps.slice(0, 3).map((mcp) => (
                    <span
                      key={mcp}
                      className="text-xs px-2 py-0.5 rounded-full bg-emerald-100/55 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                    >
                      {mcp}
                    </span>
                  ))}
                  {template.required_mcps.length > 3 && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      +{template.required_mcps.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && selectedTemplate && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedTemplate.name}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)] max-w-4xl w-full max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="p-6 border-b border-slate-200 dark:border-slate-600 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                    {selectedTemplate.name}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {selectedTemplate.category} · v{selectedTemplate.version}
                  </p>
                </div>
                <button
                  onClick={() => setShowPreview(false)}
                  aria-label="Close"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Description */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Description
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {selectedTemplate.description}
                </p>
                {selectedTemplate.detailed_description && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                    {selectedTemplate.detailed_description}
                  </p>
                )}
              </div>

              {/* Example Scenarios */}
              {selectedTemplate.example_scenarios.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                    Example Scenarios
                  </h3>
                  <ul className="list-disc list-inside space-y-1">
                    {selectedTemplate.example_scenarios.map((scenario, idx) => (
                      <li key={idx} className="text-sm text-slate-600 dark:text-slate-300">
                        {scenario}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Required Integrations */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Required Integrations
                </h3>
                {selectedTemplate.required_mcps.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.required_mcps.map((mcp) => (
                      <span
                        key={mcp}
                        className="px-2.5 py-0.5 rounded-full text-sm bg-emerald-100/55 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                      >
                        {mcp}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No integrations required</p>
                )}
              </div>

              {/* Agents */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Agents Included
                </h3>
                <div className="space-y-2">
                  {Object.keys(selectedTemplate.template_json.agents || {}).map((agentKey) => {
                    const agent = selectedTemplate.template_json.agents[agentKey];
                    return (
                      <div
                        key={agentKey}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-900 dark:border-slate-600"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{agent.name}</p>
                        {agent.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {agent.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stats */}
              <div className="flex flex-wrap items-center gap-6 text-sm text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200 dark:border-slate-600">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>{selectedTemplate.usage_count} teams using this</span>
                </div>
                {selectedTemplate.avg_rating && (
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                    <span>{selectedTemplate.avg_rating.toFixed(1)} rating</span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-slate-200 dark:border-slate-600 flex flex-wrap gap-4 justify-between items-center sticky bottom-0 bg-white dark:bg-slate-800">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                <p className="font-medium text-slate-700 dark:text-slate-200 mb-1">Apply to Organization</p>
                <p className="text-xs">All teams will inherit this agent configuration</p>
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setShowPreview(false)}>
                  Cancel
                </Button>
                <Button
                  variant="soft"
                  onClick={() => handleApply(selectedTemplate.id)}
                  disabled={applying}
                >
                  {applying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Applying...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Apply to Organization
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </TeamPageShell>
  );
}
