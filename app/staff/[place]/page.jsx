import { notFound } from 'next/navigation';
import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { NotBuiltYet } from '@/components/staff/NotBuiltYet';
import { PLACES } from '@/lib/auth/places';

/**
 * Stands in for the staff screens that are not built yet. A real page, such as
 * app/staff/doctor/page.jsx, takes its place by itself. Delete this after the last one.
 */
export default async function StaffPlacePage({ params }) {
  const path = `/staff/${(await params).place}`;
  const roles = PLACES.filter((place) => place.path === path).map((place) => place.role);
  if (roles.length === 0) notFound();

  return <ProtectedPage roles={roles}>{(user) => <NotBuiltYet user={user} />}</ProtectedPage>;
}
