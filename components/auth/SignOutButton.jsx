'use client';

import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';

/** Signs out and goes to the first page. */
export function SignOutButton({ children = 'Sign out' }) {
  async function signOut() {
    try {
      await sendJson('POST', '/api/auth/sign-out');
      // Notes of a visit that was not saved yet are kept here. The next person may use this tab.
      sessionStorage.clear();
      // A full page load clears this tab's memory, so the next person sees nothing private.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/');
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      className="min-h-12 text-small font-medium underline decoration-1 underline-offset-5"
    >
      {children}
    </button>
  );
}
