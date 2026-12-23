import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { AppointmentScreen } from '@/components/patient/visits/AppointmentScreen';

export default async function AppointmentPage({ params }) {
  const { id } = await params;
  return <ProtectedPage roles={['patient']}>{() => <AppointmentScreen id={id} />}</ProtectedPage>;
}
