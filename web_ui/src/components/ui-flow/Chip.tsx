'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { clsx } from 'clsx';

/** Chip look for non-button elements (links, list rows). */
export function chipClass(active = false) {
  return clsx(
    'inline-flex items-center shrink-0 h-8 px-3 rounded-full text-[13px] font-semibold transition-colors',
    active
      ? 'bg-emerald-100 text-emerald-600 shadow-[inset_0_0_0_1px_var(--apl-secondary-500)] dark:bg-emerald-500/20 dark:text-emerald-300'
      : 'bg-white text-slate-500 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] hover:bg-slate-100 dark:bg-transparent dark:text-slate-300 dark:hover:bg-white/5 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]',
  );
}

export function Chip({
  active = false,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; children?: ReactNode }) {
  return (
    <button
      type="button"
      {...props}
      className={clsx(chipClass(active), className)}
    >
      {children}
    </button>
  );
}
