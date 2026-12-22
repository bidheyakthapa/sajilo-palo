import { SignedOutPage } from '@/components/auth/SignedOutPage';
import { PatientSignIn } from '@/components/patient/PatientSignIn';

export default function PatientSignInPage() {
  return (
    <SignedOutPage>
      <PatientSignIn />
    </SignedOutPage>
  );
}
