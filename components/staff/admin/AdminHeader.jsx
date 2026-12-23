'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { StaffHeader } from '@/components/staff/StaffHeader';

const TABS = [
  { path: '/staff/admin', label: 'Today' },
  { path: '/staff/admin/doctors', label: 'Doctors and breaks' },
  { path: '/staff/admin/booking-duty', label: 'Booking duty' },
  { path: '/staff/admin/setup', label: 'Fees and rules' },
  { path: '/staff/admin/staff', label: 'Other staff' },
];

/** The top of every admin page, with a link to each of them. */
export function AdminHeader() {
  const path = usePathname();
  return (
    <StaffHeader title="Admin">
      <nav aria-label="Admin" className="flex flex-wrap gap-x-7.5">
        {TABS.map((tab) => {
          const isHere = tab.path === path;
          const look = isHere ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink';
          return (
            <Link
              key={tab.path}
              href={tab.path}
              aria-current={isHere ? 'page' : undefined}
              className={`flex min-h-12 items-center border-b-5 pt-1.5 text-body font-semibold lg:min-h-19 ${look}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <SignOutButton />
    </StaffHeader>
  );
}
