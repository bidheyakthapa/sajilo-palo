import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { CallAlert } from '@/components/patient/call/CallAlert';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { findPageAccess } from '@/lib/auth/pageAccess';

/**
 * Wraps a page that only some roles may open. `children` is a function that receives the
 * user, so nothing inside the page runs before the check:
 * <ProtectedPage roles={['admin']}>{(user) => <AdminScreen user={user} />}</ProtectedPage>
 */
export async function ProtectedPage({ roles, children }) {
  const { user, signInPath, homePath } = await findPageAccess({ headers: await headers() }, roles);
  if (signInPath) redirect(signInPath);
  if (homePath) return <WrongRole name={user.name} homePath={homePath} />;
  // Wherever they are, a patient must hear that they are called.
  return user.role === 'patient' ? <CallAlert>{children(user)}</CallAlert> : children(user);
}

function WrongRole({ name, homePath }) {
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <PageHeading title="You cannot open this page" />
      <p className="mt-3 mb-8">You are signed in as {name}. This page is for someone else.</p>
      <Button href={homePath} arrow>
        Go to your screen
      </Button>
      <div className="mt-3 text-center">
        <SignOutButton />
      </div>
    </main>
  );
}
