import { apiRoute } from '@/lib/api/route';
import { STATION_ROLES } from '@/lib/auth/places';
import { didNotComeAtStation } from '@/lib/services/queue/stationButtons';
import { stopSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: STATION_ROLES,
  schema: stopSchema,
  handler: ({ user, input }) => didNotComeAtStation(user, input.stopId),
});
