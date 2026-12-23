import { apiRoute } from '@/lib/api/route';
import { readReadyReturn } from '@/lib/services/booking/readyReturn';
import { bookingTimesSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient', 'reception'],
  schema: bookingTimesSchema,
  handler: ({ user, input }) => readReadyReturn(user, input),
});
