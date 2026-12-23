import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { VisitsScreen } from '@/components/patient/visits/VisitsScreen';

export default function VisitsPage() {
  return <ProtectedPage roles={['patient']}>{() => <VisitsScreen />}</ProtectedPage>;
}
