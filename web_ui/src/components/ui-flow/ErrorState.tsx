'use client';

import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

/** Shown instead of an empty state when the primary load failed, so an outage never looks like lost data. */
export function ErrorState({
  title,
  message,
  onRetry,
}: {
  title: string;
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl bg-white shadow-[inset_0_0_0_1px_var(--apl-neutral-200)] p-12 flex flex-col items-center text-center dark:bg-slate-800 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
    >
      <AlertTriangle aria-hidden className="w-6 h-6 text-rose-500 dark:text-rose-400" />
      <h2 className="mt-3 text-lg font-semibold text-slate-700 dark:text-white">{title}</h2>
      <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-[48ch] dark:text-slate-300">
        {message || "The server didn't respond. Your data is safe."}
      </p>
      {onRetry ? (
        <div className="mt-6">
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}
