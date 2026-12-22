import { WaitingRoomScreen } from '@/components/screen/WaitingRoomScreen';

/** Open to everyone, because it hangs on the wall and shows no names. */
export default async function WaitingRoomPage({ params }) {
  return <WaitingRoomScreen departmentId={(await params).id} />;
}
