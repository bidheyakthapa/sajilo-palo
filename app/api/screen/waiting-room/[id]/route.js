import { ANYONE, apiRoute } from '@/lib/api/route';
import { readWaitingRoom } from '@/lib/services/screen/readWaitingRoom';
import { departmentSchema } from '@/lib/validation/id';

/** For the screen on the wall. It has no names in it, so nobody has to sign in. */
export const GET = apiRoute({
  roles: ANYONE,
  schema: departmentSchema,
  handler: ({ input }) => readWaitingRoom(input.id),
});
