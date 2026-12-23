import { ActionRow } from '@/components/patient/ActionRow';
import { PageHeading } from '@/components/ui/PageHeading';
import { listWaitingRooms } from '@/lib/services/screen/readWaitingRoom';

// The departments are in the database, so this cannot be drawn when the site is built.
export const dynamic = 'force-dynamic';

/** For whoever sets up a screen on the wall: choose the department once. */
export default async function ChooseWaitingRoomPage() {
  const departments = await listWaitingRooms();
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <PageHeading title="Which waiting room is this screen in?" />
      <div className="mt-6">
        {departments.map(({ id, name }) => (
          <ActionRow key={id} title={name} href={`/screen/waiting-room/${id}`} />
        ))}
      </div>
    </main>
  );
}
