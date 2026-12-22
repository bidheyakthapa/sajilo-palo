import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { VisitTimeScreen } from '@/components/patient/visits/VisitTimeScreen';

/** Picks the time to come back with a report. The id is the ticket that waits for it. */
export default async function ReportTimePage({ params }) {
  const { id } = await params;
  return (
    <ProtectedPage roles={['patient']}>
      {() => (
        <VisitTimeScreen
          title="When can you come?"
          action="Book"
          timesPath={`/api/return-visits/${id}/times`}
          savePath={`/api/return-visits/${id}`}
          backHref={`/patient/ticket/${id}`}
        />
      )}
    </ProtectedPage>
  );
}
