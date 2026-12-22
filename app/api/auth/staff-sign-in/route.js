import { ANYONE, apiRoute } from '@/lib/api/route';
import { answerWithCookie } from '@/lib/auth/answerWithCookie';
import { signInStaff } from '@/lib/services/staffSignIn';
import { staffSignInSchema } from '@/lib/validation/signIn';

export const POST = apiRoute({
  roles: ANYONE,
  schema: staffSignInSchema,
  handler: async ({ input }) => answerWithCookie(await signInStaff(input)),
});
