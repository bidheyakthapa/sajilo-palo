import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { JoinScreen } from '@/components/patient/join/JoinScreen';

export default function JoinPage() {
  return <ProtectedPage roles={['patient']}>{() => <JoinScreen />}</ProtectedPage>;
}
