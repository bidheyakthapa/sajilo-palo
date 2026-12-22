import { notFound } from 'next/navigation';
import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { PageHeading } from '@/components/ui/PageHeading';
import { PLACES } from '@/lib/auth/places';

/**
 * Stands in for the staff screens that are not built yet. A real page, such as
 * app/staff/doctor/page.jsx, takes its place by itself. Delete this after the last one.
 */
export default async function StaffPlacePage({ params }) {
  const path = `/staff/${(await params).place}`;
  const roles = PLACES.filter((place) => place.path === path).map((place) => place.role);
  if (roles.length === 0) notFound();

  return (
    <ProtectedPage roles={roles}>
      {(user) => (
        <main className="mx-auto max-w-md px-6 py-10">
          <PageHeading title={user.stationName ?? user.name} />
          <p className="mt-3 mb-6 text-muted">
            {user.name}, you are signed in. This screen is not built yet.
          </p>
          <SignOutButton />
        </main>
      )}
    </ProtectedPage>
  );
}
