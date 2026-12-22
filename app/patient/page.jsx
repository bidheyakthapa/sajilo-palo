import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { PageHeading } from '@/components/ui/PageHeading';

/** A short home page. The patient features add to it. */
export default function PatientHomePage() {
  return (
    <ProtectedPage roles={['patient']}>
      {(user) => (
        <main className="mx-auto max-w-md px-6 py-10">
          <PageHeading title={`Namaste, ${user.name.split(' ')[0]}`} />
          <p className="mt-3 mb-6 text-muted">You are signed in.</p>
          <SignOutButton />
        </main>
      )}
    </ProtectedPage>
  );
}
