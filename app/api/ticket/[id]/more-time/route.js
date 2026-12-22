import { apiRoute } from '@/lib/api/route';
import { askForMoreTime } from '@/lib/services/tickets/patientChoices';
import { ticketSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['patient'],
  schema: ticketSchema,
  handler: ({ user, input }) => askForMoreTime(user, input.id),
});
