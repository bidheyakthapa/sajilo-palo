import { apiRoute } from '@/lib/api/route';
import { listChoices } from '@/lib/services/reception/listChoices';

export const GET = apiRoute({
  roles: ['reception'],
  handler: () => listChoices(),
});
