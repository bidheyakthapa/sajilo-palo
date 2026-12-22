import { ANYONE, apiRoute } from '@/lib/api/route';
import { answerWithCookie } from '@/lib/auth/answerWithCookie';
import { addNewPatient } from '@/lib/services/patientSignIn';
import { newPatientSchema } from '@/lib/validation/signIn';

export const POST = apiRoute({
  roles: ANYONE,
  schema: newPatientSchema,
  handler: async ({ input, request }) => answerWithCookie(await addNewPatient(input, request)),
});
