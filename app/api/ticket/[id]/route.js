import { apiRoute } from '@/lib/api/route';
import { readTicket } from '@/lib/services/tickets/readTicket';
import { ticketSchema } from '@/lib/validation/checkIn';

export const GET = apiRoute({
  roles: ['patient'],
  schema: ticketSchema,
  handler: ({ user, input }) => readTicket(user, input.id),
});
