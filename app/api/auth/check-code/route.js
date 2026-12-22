import { ANYONE, apiRoute } from '@/lib/api/route';
import { answerWithCookie } from '@/lib/auth/answerWithCookie';
import { signInPatient } from '@/lib/services/patientSignIn';
import { codeSchema } from '@/lib/validation/signIn';

export const POST = apiRoute({
  roles: ANYONE,
  schema: codeSchema,
  handler: async ({ input, request }) => answerWithCookie(await signInPatient(input, request)),
});
