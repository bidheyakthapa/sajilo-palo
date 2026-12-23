import { SignOutButton } from '@/components/auth/SignOutButton';
import { PageHeading } from '@/components/ui/PageHeading';

/** Stands in for a staff screen that a later step builds. */
export function NotBuiltYet({ user }) {
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <PageHeading title={user.stationName ?? user.name} />
      <p className="mt-3 mb-6 text-muted">
        {user.name}, you are signed in. This screen is not built yet.
      </p>
      <SignOutButton />
    </main>
  );
}
