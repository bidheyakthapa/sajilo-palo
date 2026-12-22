import { apiRoute } from '@/lib/api/route';
import { attachReport } from '@/lib/services/lab/changeReport';
import { listReportsToSend } from '@/lib/services/lab/listReports';
import { attachReportSchema } from '@/lib/validation/report';

export const GET = apiRoute({ roles: ['lab'], handler: () => listReportsToSend() });

export const POST = apiRoute({
  roles: ['lab'],
  schema: attachReportSchema,
  handler: ({ user, input }) => attachReport(user, input),
});
