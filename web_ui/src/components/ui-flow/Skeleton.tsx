'use client';

import { clsx } from 'clsx';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={clsx('rounded-lg bg-slate-200/70 shimmer dark:bg-white/5', className)} aria-hidden />
  );
}
