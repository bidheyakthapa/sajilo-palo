import { apiRoute } from '@/lib/api/route';
import { DESK_ROLES } from '@/lib/auth/places';
import { claimDesk, listDesks } from '@/lib/services/desks';
import { deskSchema } from '@/lib/validation/signIn';

export const GET = apiRoute({
  roles: DESK_ROLES,
  handler: ({ user }) => listDesks(user),
});

export const POST = apiRoute({
  roles: DESK_ROLES,
  schema: deskSchema,
  handler: ({ user, input }) => claimDesk(user, input.stationId),
});
