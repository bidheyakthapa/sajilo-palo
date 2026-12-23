import { apiRoute } from '@/lib/api/route';
import { openReportFile } from '@/lib/services/lab/openReportFile';
import { reportSchema } from '@/lib/validation/report';

const openFile = apiRoute({
  roles: ['patient', 'doctor'],
  schema: reportSchema,
  handler: ({ user, input }) => openReportFile(user, input.id),
});

/** A link opens this in a new tab, so a person who may not see the file gets a page to read. */
export async function GET(request, context) {
  const response = await openFile(request, context);
  const isInTab = request.headers.get('Accept')?.includes('text/html');
  if (response.ok || !isInTab) return response;
  return new Response(null, { status: 303, headers: { Location: '/report-not-opened' } });
}
