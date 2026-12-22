import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { DoctorScreen } from '@/components/staff/doctor/DoctorScreen';

export default function DoctorPage() {
  return <ProtectedPage roles={['doctor']}>{() => <DoctorScreen />}</ProtectedPage>;
}
