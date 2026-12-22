import { homePathOf } from '@/lib/auth/places';
import { findSignedInUser } from '@/lib/auth/session';

/**
 * Decides whether the person behind a request may open a page. The answer has one of these:
 * `signInPath` for someone who must sign in first, `homePath` for someone with the wrong role,
 * or only the `user` when all is well.
 */
export async function findPageAccess(request, roles) {
  const user = await findSignedInUser(request);
  if (!user) {
    return { signInPath: roles.includes('patient') ? '/patient/sign-in' : '/staff/sign-in' };
  }
  if (!roles.includes(user.role)) return { user, homePath: homePathOf(user) };
  return { user };
}
