import { ANYONE, apiRoute } from '@/lib/api/route';
import { askForCode } from '@/lib/services/patientSignIn';
import { phoneSchema } from '@/lib/validation/signIn';

export const POST = apiRoute({
  roles: ANYONE,
  schema: phoneSchema,
  handler: ({ input }) => askForCode(input),
});
