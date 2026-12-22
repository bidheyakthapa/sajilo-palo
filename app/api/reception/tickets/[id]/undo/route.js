import { apiRoute } from '@/lib/api/route';
import { undoCheckIn } from '@/lib/services/checkIn/closeVisit';
import { ticketSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['reception'],
  schema: ticketSchema,
  handler: ({ input }) => undoCheckIn(input.id),
});
