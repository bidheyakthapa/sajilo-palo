import { apiRoute } from '@/lib/api/route';
import { drawCheckInCode } from '@/lib/services/checkIn/drawCheckInCode';

/** Only for staff. If anyone could read it, they could check in from home. */
export const GET = apiRoute({
  roles: ['reception', 'admin'],
  handler: () => drawCheckInCode(),
});
