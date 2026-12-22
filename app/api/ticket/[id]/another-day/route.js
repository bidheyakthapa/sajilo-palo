import { apiRoute } from '@/lib/api/route';
import { comeAnotherDay } from '@/lib/services/tickets/patientChoices';
import { anotherDaySchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['patient'],
  schema: anotherDaySchema,
  handler: ({ user, input }) => comeAnotherDay(user, input),
});
