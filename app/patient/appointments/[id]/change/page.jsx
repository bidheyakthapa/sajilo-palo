import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { VisitTimeScreen } from '@/components/patient/visits/VisitTimeScreen';

export default async function ChangeTimePage({ params }) {
  const { id } = await params;
  return (
    <ProtectedPage roles={['patient']}>
      {() => (
        <VisitTimeScreen
          title="When can you come?"
          action="Move to"
          timesPath={`/api/appointments/${id}/times`}
          savePath={`/api/appointments/${id}/move`}
          backHref={`/patient/appointments/${id}`}
        />
      )}
    </ProtectedPage>
  );
}
