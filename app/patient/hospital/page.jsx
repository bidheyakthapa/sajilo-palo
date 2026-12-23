import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { HospitalScreen } from '@/components/patient/hospital/HospitalScreen';

export default function HospitalPage() {
  return <ProtectedPage roles={['patient']}>{() => <HospitalScreen />}</ProtectedPage>;
}
