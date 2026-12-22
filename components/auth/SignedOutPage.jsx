import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { homePathOf } from '@/lib/auth/places';
import { findSignedInUser } from '@/lib/auth/session';

/**
 * Wraps a sign-in page. Someone who is already signed in goes to their own screen. They must
 * sign out first to become someone else, and signing out is what frees a desk.
 */
export async function SignedOutPage({ children }) {
  const user = await findSignedInUser({ headers: await headers() });
  if (user) redirect(homePathOf(user));
  return children;
}
