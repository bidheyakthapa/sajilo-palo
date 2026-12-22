import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { ChooseWorkplace } from '@/components/staff/ChooseWorkplace';
import { StaffSignInFrame } from '@/components/staff/StaffSignInFrame';
import { STAFF_ROLES } from '@/lib/auth/places';

export default function WorkplacePage() {
  return (
    <ProtectedPage roles={STAFF_ROLES}>
      {(user) => (
        <StaffSignInFrame>
          <ChooseWorkplace name={user.name} role={user.role} />
        </StaffSignInFrame>
      )}
    </ProtectedPage>
  );
}
