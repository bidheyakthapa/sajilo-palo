import { ANYONE, apiRoute } from '@/lib/api/route';
import { answerWithCookie } from '@/lib/auth/answerWithCookie';
import { EMPTY_SESSION_COOKIE } from '@/lib/auth/sessionCookie';
import { signOut } from '@/lib/services/signOut';

/** Open to anyone, so that an old cookie can always be cleared. */
export const POST = apiRoute({
  roles: ANYONE,
  handler: async ({ request }) => {
    await signOut(request);
    return answerWithCookie({ ok: true, cookie: EMPTY_SESSION_COOKIE });
  },
});
