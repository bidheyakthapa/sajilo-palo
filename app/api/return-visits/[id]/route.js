import { apiRoute } from '@/lib/api/route';
import { bookReturnVisit } from '@/lib/services/booking/returnVisit';
import { changeTimeSchema } from '@/lib/validation/booking';

export const POST = apiRoute({
  roles: ['patient', 'reception'],
  schema: changeTimeSchema,
  handler: ({ user, input }) => bookReturnVisit(user, input),
});
