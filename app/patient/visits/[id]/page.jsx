import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { SummaryScreen } from '@/components/patient/visit/SummaryScreen';

export default async function VisitPage({ params }) {
  const { id } = await params;
  return <ProtectedPage roles={['patient']}>{() => <SummaryScreen id={id} />}</ProtectedPage>;
}
