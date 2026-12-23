import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { sayDoctorsAreAway } from '@/lib/sayDoctorsAreAway';

/**
 * For a visit today whose doctor is away. The patient decides, never the system. Another doctor is
 * offered only to a follow-up, and only while someone else is here.
 */
export function DoctorAwayStep({ person, isBusy, onOtherDoctor, onBack }) {
  const { bookedId, bookedDepartmentName, hasOtherDoctor } = person;
  const changePath = `/patient/appointments/${bookedId}/change`;

  if (!hasOtherDoctor) {
    return (
      <PatientPage>
        <PageHeading title={sayDoctorsAreAway(bookedDepartmentName)} onBack={onBack} />
        <p className="mt-5">You have not paid anything. Please pick another day.</p>
        <div className="mt-auto pt-8">
          <Button arrow href={changePath}>
            Pick another day
          </Button>
        </div>
      </PatientPage>
    );
  }

  return (
    <PatientPage>
      <PageHeading title={`${person.bookedDoctorName} is away today`} onBack={onBack} />
      <p className="mt-5">
        You can see another doctor today, or come back on another day to see{' '}
        {person.bookedDoctorName}.
      </p>
      <div className="mt-auto flex flex-col gap-3.5 pt-8">
        <Button arrow disabled={isBusy} onClick={onOtherDoctor}>
          See another doctor today
        </Button>
        <Button look="soft" arrow href={changePath}>
          Pick another day
        </Button>
      </div>
    </PatientPage>
  );
}
