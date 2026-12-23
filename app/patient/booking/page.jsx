import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { BookingScreen } from '@/components/patient/booking/BookingScreen';

/** The address may already say who and which department, for someone who could not walk in. */
export default async function BookingPage({ searchParams }) {
  const { patientId, departmentId, departmentName } = await searchParams;
  const clinic = { id: Number(departmentId), name: departmentName };
  const chosen = patientId && departmentId ? { patientId: Number(patientId), clinic } : null;

  return (
    <ProtectedPage roles={['patient']}>{() => <BookingScreen chosen={chosen} />}</ProtectedPage>
  );
}
