import { apiRoute } from '@/lib/api/route';
import { STATION_ROLES } from '@/lib/auth/places';
import { callAgainAtStation } from '@/lib/services/queue/stationButtons';
import { stopSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: STATION_ROLES,
  schema: stopSchema,
  handler: ({ user, input }) => callAgainAtStation(user, input.stopId),
});
