import { apiRoute } from '@/lib/api/route';
import { listBookingDuty } from '@/lib/services/admin/bookingDuty/listBookingDays';
import { saveBookingDuty } from '@/lib/services/admin/bookingDuty/saveBookingDuty';
import { bookingDutySchema } from '@/lib/validation/admin/bookingDuty';

export const GET = apiRoute({ roles: ['admin'], handler: () => listBookingDuty() });

export const POST = apiRoute({
  roles: ['admin'],
  schema: bookingDutySchema,
  handler: ({ input }) => saveBookingDuty(input),
});
