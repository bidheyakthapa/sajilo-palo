import { apiRoute } from '@/lib/api/route';
import { listBookingDays } from '@/lib/services/booking/bookTime';
import { clinicSchema } from '@/lib/validation/booking';

export const GET = apiRoute({
  roles: ['patient'],
  schema: clinicSchema,
  handler: ({ input }) => listBookingDays(input),
});
