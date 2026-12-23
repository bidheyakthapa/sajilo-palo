import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { BookingScreen } from '@/components/patient/booking/BookingScreen';

/** The address may already say who and which department, for someone who could not walk in. */
export default async function BookingPage({ searchParams }) {
  const { patientId, departmentId } = await searchParams;
  // Only numbers. A text from the address would look as if the hospital said it.
  const chosen =
    patientId && departmentId
      ? { patientId: Number(patientId), clinic: { id: Number(departmentId) } }
      : null;

  return (
    <ProtectedPage roles={['patient']}>{() => <BookingScreen chosen={chosen} />}</ProtectedPage>
  );
}
