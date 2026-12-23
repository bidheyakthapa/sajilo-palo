import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { AddPersonScreen } from '@/components/patient/family/AddPersonScreen';

export default function AddPersonPage() {
  return <ProtectedPage roles={['patient']}>{() => <AddPersonScreen />}</ProtectedPage>;
}
