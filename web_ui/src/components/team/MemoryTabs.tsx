'use client';

import Link from 'next/link';
import { chipClass } from '@/components/ui-flow';
import { usePathname } from 'next/navigation';

const TABS = [
  {
    label: 'Overview',
    href: '/team/memory',
    isActive: (pathname: string) =>
      pathname === '/team/memory' || pathname === '/team/memory/',
  },
  {
    label: 'Episodes',
    href: '/team/memory/episodes',
    isActive: (pathname: string) => pathname.startsWith('/team/memory/episodes'),
  },
  {
    label: 'Search',
    href: '/team/memory/search',
    isActive: (pathname: string) => pathname.startsWith('/team/memory/search'),
  },
  {
    label: 'Strategies',
    href: '/team/memory/strategies',
    isActive: (pathname: string) => pathname.startsWith('/team/memory/strategies'),
  },
] as const;

export function MemoryTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Memory sections" className="relative">
      <div className="-mx-5 px-5 md:mx-0 md:px-0 flex gap-2 whitespace-nowrap overflow-x-auto [scrollbar-width:none]">
        {TABS.map((tab) => {
          const active = tab.isActive(pathname);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={chipClass(active)}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 -right-5 w-8 bg-gradient-to-l from-background md:hidden" />
    </nav>
  );
}
