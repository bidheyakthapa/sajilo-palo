import { apiRoute } from '@/lib/api/route';
import { DESK_ROLES } from '@/lib/auth/places';
import { readCounter } from '@/lib/services/counter/readCounter';

export const GET = apiRoute({
  roles: DESK_ROLES,
  handler: ({ user }) => readCounter(user),
});
