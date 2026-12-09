'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, Menu, X } from 'lucide-react';
import { clsx } from 'clsx';
import { LogoFull } from './Logo';
import { useState } from 'react';
import { AccountMenu } from './AccountMenu';

// Navigation when not logged in
const guestNavigation = [
  { name: 'Sign In', href: '/settings', icon: ShieldCheck },
];

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  // Signed-in roles get AppShell (RootChrome); this sidebar only serves guests.
  const nav = guestNavigation;

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        type="button"
        className="lg:hidden fixed top-3 left-3 z-50 rounded-lg bg-white p-2 text-slate-600 shadow-[inset_0_0_0_1px_var(--apl-neutral-300)] dark:bg-slate-800 dark:text-slate-300 dark:shadow-[inset_0_0_0_1px_var(--apl-neutral-600)]"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
      >
        {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Sidebar Container */}
      <div className={clsx(
        "fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-[inset_-1px_0_0_var(--apl-neutral-300)] dark:bg-slate-800 dark:shadow-[inset_-1px_0_0_var(--apl-neutral-600)] transform transition-transform duration-200 ease-[var(--apl-ease)] lg:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo Area */}
          <div className="h-16 flex items-center pl-16 pr-6 lg:pl-6 shadow-[inset_0_-1px_0_var(--apl-neutral-300)] dark:shadow-[inset_0_-1px_0_var(--apl-neutral-600)]">
            <LogoFull />
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {nav.map((item) => {
              const isActive = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={clsx(
                    "flex items-center h-10 px-3 text-sm rounded-lg transition-colors group",
                    isActive
                      ? "bg-emerald-100 text-emerald-600 font-semibold dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-slate-500 font-medium hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                  )}
                >
                  <item.icon className={clsx("w-5 h-5 mr-3 transition-colors", isActive ? "text-current" : "text-slate-400 group-hover:text-current")} />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User / Footer */}
          <div className="p-4 shadow-[inset_0_1px_0_var(--apl-neutral-300)] dark:shadow-[inset_0_1px_0_var(--apl-neutral-600)]">
            <AccountMenu />
          </div>
        </div>
      </div>
      
      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
