import { apiRoute } from '@/lib/api/route';
import { listActiveTickets } from '@/lib/services/tickets/readTicket';

export const GET = apiRoute({
  roles: ['patient'],
  handler: ({ user }) => listActiveTickets(user),
});
