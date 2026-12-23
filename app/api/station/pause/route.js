import { apiRoute } from '@/lib/api/route';
import { pauseLine } from '@/lib/services/doctor/breaks';

export const POST = apiRoute({
  roles: ['doctor'],
  handler: ({ user }) => pauseLine(user),
});
