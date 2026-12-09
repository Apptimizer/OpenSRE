'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { Panel } from './Panel';

const TONE = {
  success: 'text-green-600 dark:text-green-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
} as const;

/** KPI card. Callers pass `tone` only when the count is > 0; use '—' as the value when there is no data. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof TONE;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <Panel className={clsx('p-4 min-w-0', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />}
      </div>
      <div className={clsx('mt-2 text-2xl font-semibold tabular-nums', tone ? TONE[tone] : 'text-slate-700 dark:text-white')}>
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-slate-500 tabular-nums">{hint}</div>}
    </Panel>
  );
}
