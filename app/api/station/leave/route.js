import { apiRoute } from '@/lib/api/route';
import { leaveForToday } from '@/lib/services/doctor/breaks';

export const POST = apiRoute({
  roles: ['doctor'],
  handler: ({ user }) => leaveForToday(user),
});
