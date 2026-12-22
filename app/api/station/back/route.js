import { apiRoute } from '@/lib/api/route';
import { comeBack } from '@/lib/services/doctor/breaks';

export const POST = apiRoute({
  roles: ['doctor'],
  handler: ({ user }) => comeBack(user),
});
