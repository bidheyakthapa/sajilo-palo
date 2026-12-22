import { apiRoute } from '@/lib/api/route';
import { cancelOwnVisit } from '@/lib/services/checkIn/closeVisit';
import { ticketSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['patient'],
  schema: ticketSchema,
  handler: ({ user, input }) => cancelOwnVisit(user, input.id),
});
