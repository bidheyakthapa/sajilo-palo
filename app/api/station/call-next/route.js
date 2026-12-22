import { apiRoute } from '@/lib/api/route';
import { STATION_ROLES } from '@/lib/auth/places';
import { callNextAtStation } from '@/lib/services/counter/station';

export const POST = apiRoute({
  roles: STATION_ROLES,
  handler: ({ user }) => callNextAtStation(user),
});
