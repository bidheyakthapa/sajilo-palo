import { apiRoute } from '@/lib/api/route';
import { listTransferChoices } from '@/lib/services/doctor/transfer';
import { transferChoicesSchema } from '@/lib/validation/visit';

export const GET = apiRoute({
  roles: ['doctor'],
  schema: transferChoicesSchema,
  handler: ({ user, input }) => listTransferChoices(user, input.stopId),
});
