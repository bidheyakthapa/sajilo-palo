import { apiRoute } from '@/lib/api/route';
import { openHistory } from '@/lib/services/doctor/history';
import { patientSchema } from '@/lib/validation/checkIn';

/** A POST and not a GET, because each time it adds a row to the access log. */
export const POST = apiRoute({
  roles: ['doctor'],
  schema: patientSchema,
  handler: ({ user, input }) => openHistory(user, input.patientId),
});
