import { apiRoute } from '@/lib/api/route';
import { checkInForReport } from '@/lib/services/reception/checkInForReport';
import { reportCheckInSchema } from '@/lib/validation/booking';

export const POST = apiRoute({
  roles: ['reception'],
  schema: reportCheckInSchema,
  handler: ({ user, input }) => checkInForReport(user, input),
});
