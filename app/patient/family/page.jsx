import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { FamilyScreen } from '@/components/patient/family/FamilyScreen';

export default function FamilyPage() {
  return <ProtectedPage roles={['patient']}>{() => <FamilyScreen />}</ProtectedPage>;
}
