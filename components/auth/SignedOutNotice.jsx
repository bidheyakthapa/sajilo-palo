'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SIGNED_OUT_EVENT } from '@/lib/api/request';

/**
 * A bar with a link to the sign-in page, shown on any screen whose session has ended.
 * It does not leave the page by itself, so nothing that was typed is lost.
 */
export function SignedOutNotice() {
  const path = usePathname();
  const [endedOn, setEndedOn] = useState(null);

  useEffect(() => {
    const remember = () => setEndedOn(window.location.pathname);
    window.addEventListener(SIGNED_OUT_EVENT, remember);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, remember);
  }, []);

  // Going to another page, such as the sign-in, makes the notice old.
  if (endedOn && endedOn !== path) setEndedOn(null);
  if (endedOn !== path) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-x-6 bg-ink px-6 pt-1 font-medium text-white"
    >
      You are signed out.
      <Link
        href={path.startsWith('/patient') ? '/patient/sign-in' : '/staff/sign-in'}
        className="flex min-h-12 items-center underline underline-offset-5"
      >
        Sign in again
      </Link>
    </div>
  );
}
