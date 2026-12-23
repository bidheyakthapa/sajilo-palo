import { redirect } from 'next/navigation';
import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { CounterScreen } from '@/components/staff/counter/CounterScreen';
import { NotBuiltYet } from '@/components/staff/NotBuiltYet';
import { DESK_ROLES } from '@/lib/auth/places';

export default function CounterPage() {
  return <ProtectedPage roles={DESK_ROLES}>{showCounter}</ProtectedPage>;
}

function showCounter(user) {
  if (!user.stationId) redirect('/staff');
  // The lab and the pharmacy get this screen too, once CounterScreen knows their work.
  if (user.role !== 'payment') return <NotBuiltYet user={user} />;
  return <CounterScreen role={user.role} stationName={user.stationName} />;
}
