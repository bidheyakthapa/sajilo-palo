import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { ReceptionScreen } from '@/components/staff/reception/ReceptionScreen';

export default function ReceptionPage() {
  return <ProtectedPage roles={['reception']}>{() => <ReceptionScreen />}</ProtectedPage>;
}
