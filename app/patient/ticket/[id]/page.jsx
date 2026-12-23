import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { TicketScreen } from '@/components/patient/ticket/TicketScreen';

export default async function TicketPage({ params }) {
  const { id } = await params;
  return <ProtectedPage roles={['patient']}>{() => <TicketScreen id={id} />}</ProtectedPage>;
}
