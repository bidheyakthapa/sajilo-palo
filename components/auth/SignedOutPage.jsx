import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { homePathOf } from '@/lib/auth/places';
import { findSignedInUser } from '@/lib/auth/session';

/**
 * Wraps a sign-in page. Someone who is already signed in goes to their own screen, where they can
 * sign out. A sign-in form that was open before that still works. The server then ends the old
 * session and frees its desk, see endOldSession in lib/services/signOut.js.
 */
export async function SignedOutPage({ children }) {
  const user = await findSignedInUser({ headers: await headers() });
  if (user) redirect(homePathOf(user));
  return children;
}
