'use client';

import { Building2, FileText, House, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/patient', label: 'Home', icon: House },
  { href: '/patient/visits', label: 'Visits', icon: FileText },
  { href: '/patient/family', label: 'Family', icon: Users },
  { href: '/patient/hospital', label: 'Hospital', icon: Building2 },
];

/** The four main places for a patient, at the bottom of the screen. */
export function PatientTabs() {
  const path = usePathname();

  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 -mx-6 -mb-6 grid grid-cols-4 border-t border-line bg-white px-3 pb-2"
    >
      {TABS.map(({ href, label, icon: Icon }) => {
        const isHere = href === path;
        const look = isHere ? 'border-ink font-bold' : 'border-white font-medium text-muted';
        return (
          <Link
            key={href}
            href={href}
            aria-current={isHere ? 'page' : undefined}
            className={`-mt-px flex min-h-16.5 flex-col items-center justify-center gap-1 border-t-4 text-label leading-none ${look}`}
          >
            <Icon aria-hidden="true" size={25} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
