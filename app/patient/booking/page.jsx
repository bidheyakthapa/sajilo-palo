import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { BookingScreen } from '@/components/patient/booking/BookingScreen';

export default function BookingPage() {
  return <ProtectedPage roles={['patient']}>{() => <BookingScreen />}</ProtectedPage>;
}
