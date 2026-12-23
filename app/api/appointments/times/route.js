import { apiRoute } from '@/lib/api/route';
import { listBookingDays } from '@/lib/services/booking/bookTime';
import { bookingTimesSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient'],
  schema: bookingTimesSchema,
  handler: ({ user, input }) => listBookingDays(user, input),
});
