import { Plus } from 'lucide-react';
import { ActionRow } from '@/components/patient/ActionRow';
import { PatientPage } from '@/components/patient/PatientPage';
import { PageHeading } from '@/components/ui/PageHeading';
import { describeRelation } from '@/lib/describeRelation';
import { firstName } from '@/lib/firstName';
import { formatTime } from '@/lib/time/clock';

/** Step 1. Someone who is booked today needs only this one tap. */
export function WhoStep({ people, progress, isBusy, onChoose }) {
  return (
    <PatientPage>
      <PageHeading title="Who is the visit for?" backHref="/patient" aside={progress} />
      <div className="mt-6 border-b border-line">
        {people.map((person) => (
          <ActionRow
            key={person.id}
            size="large"
            title={firstName(person.name)}
            detail={describePerson(person)}
            disabled={isBusy}
            onClick={() => onChoose(person)}
          />
        ))}
        <ActionRow title="Someone else" icon={Plus} href="/patient/family" />
      </div>
    </PatientPage>
  );
}

function describePerson({ relation, age, bookedAt, bookedDepartmentName }) {
  if (bookedAt) return `Booked for ${formatTime(bookedAt)}, ${bookedDepartmentName}`;
  return `${describeRelation(relation)}, ${age} years`;
}
