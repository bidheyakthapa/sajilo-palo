import { SignedOutPage } from '@/components/auth/SignedOutPage';
import { StaffSignIn } from '@/components/staff/StaffSignIn';
import { StaffSignInFrame } from '@/components/staff/StaffSignInFrame';

export default function StaffSignInPage() {
  return (
    <SignedOutPage>
      <StaffSignInFrame>
        <StaffSignIn />
      </StaffSignInFrame>
    </SignedOutPage>
  );
}
