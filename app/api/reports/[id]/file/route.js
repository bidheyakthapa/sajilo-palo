import { apiRoute } from '@/lib/api/route';
import { openReportFile } from '@/lib/services/lab/openReportFile';
import { reportSchema } from '@/lib/validation/report';

export const GET = apiRoute({
  roles: ['patient', 'doctor'],
  schema: reportSchema,
  handler: ({ user, input }) => openReportFile(user, input.id),
});
