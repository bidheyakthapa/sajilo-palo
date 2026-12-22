import { apiRoute } from '@/lib/api/route';
import { bookTime } from '@/lib/services/booking/bookTime';
import { listUpcoming } from '@/lib/services/booking/listUpcoming';
import { bookingSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient'],
  handler: ({ user }) => listUpcoming(user),
});

export const POST = apiRoute({
  roles: ['patient'],
  schema: bookingSchema,
  handler: ({ user, input }) => bookTime(user, input),
});
