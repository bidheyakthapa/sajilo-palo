import { apiRoute } from '@/lib/api/route';
import { listNewTimes } from '@/lib/services/booking/ownAppointment';
import { visitTimesSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient'],
  schema: visitTimesSchema,
  handler: ({ user, input }) => listNewTimes(user, input),
});
