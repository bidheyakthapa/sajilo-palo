import { headers } from 'next/headers';
import { SignedOutPage } from '@/components/auth/SignedOutPage';
import { PatientSignIn } from '@/components/patient/PatientSignIn';
import { hasFreshScan } from '@/lib/auth/scanCookie';
import { now } from '@/lib/time/clock';

/** Someone who has just scanned the code goes on to take a number after signing in. */
export default async function PatientSignInPage() {
  const hasScanned = hasFreshScan({ headers: await headers() }, now());
  return (
    <SignedOutPage>
      <PatientSignIn nextPath={hasScanned ? '/patient/join' : '/patient'} />
    </SignedOutPage>
  );
}
