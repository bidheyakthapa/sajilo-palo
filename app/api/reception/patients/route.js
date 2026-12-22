import { apiRoute } from '@/lib/api/route';
import { addPatient } from '@/lib/services/reception/addPatient';
import { addPatientSchema } from '@/lib/validation/reception';

export const POST = apiRoute({
  roles: ['reception'],
  schema: addPatientSchema,
  handler: ({ user, input }) => addPatient(user, input),
});
