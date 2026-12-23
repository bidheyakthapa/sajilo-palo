import { apiRoute } from '@/lib/api/route';
import { listAllDesks } from '@/lib/services/admin/desks/openDesk';

export const GET = apiRoute({ roles: ['admin'], handler: () => listAllDesks() });
