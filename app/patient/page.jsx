import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { HomeScreen } from '@/components/patient/home/HomeScreen';
import { firstName } from '@/lib/firstName';

export default function PatientHomePage() {
  return (
    <ProtectedPage roles={['patient']}>
      {(user) => <HomeScreen name={firstName(user.name)} />}
    </ProtectedPage>
  );
}
