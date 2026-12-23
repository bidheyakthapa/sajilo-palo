import { apiRoute } from '@/lib/api/route';
import { comeAnotherDay } from '@/lib/services/tickets/doctorGone';
import { anotherDaySchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['patient', 'reception'],
  schema: anotherDaySchema,
  handler: ({ user, input }) => comeAnotherDay(user, input),
});
