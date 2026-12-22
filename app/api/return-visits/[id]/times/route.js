import { apiRoute } from '@/lib/api/route';
import { listReturnTimes } from '@/lib/services/booking/returnVisit';
import { visitTimesSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient', 'reception'],
  schema: visitTimesSchema,
  handler: ({ user, input }) => listReturnTimes(user, input),
});
