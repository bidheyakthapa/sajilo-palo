import { apiRoute } from '@/lib/api/route';
import { changeReportDay } from '@/lib/services/lab/changeReport';
import { reportDaySchema } from '@/lib/validation/report';

export const POST = apiRoute({
  roles: ['lab'],
  schema: reportDaySchema,
  handler: ({ user, input }) => changeReportDay(user, input),
});
