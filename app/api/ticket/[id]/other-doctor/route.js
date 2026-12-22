import { apiRoute } from '@/lib/api/route';
import { seeOtherDoctor } from '@/lib/services/tickets/patientChoices';
import { ticketSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['patient'],
  schema: ticketSchema,
  handler: ({ user, input }) => seeOtherDoctor(user, input.id),
});
