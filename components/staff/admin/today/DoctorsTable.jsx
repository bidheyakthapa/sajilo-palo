import { EmptyState } from '@/components/ui/ScreenStates';

const COLUMNS = ['Doctor', 'Department', 'Wait now', 'Status'];

/** The doctors who work today, with the wait of a new patient in their line. */
export function DoctorsTable({ doctors }) {
  if (doctors.length === 0) return <EmptyState title="No doctor works today." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-160 border-t-3 border-ink text-left text-small">
        <thead>
          <tr className="border-b border-line text-label text-muted">
            {COLUMNS.map((name) => (
              <th key={name} scope="col" className="w-1/4 pt-3 pr-5 pb-2.5 font-semibold">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {doctors.map((doctor) => (
            <DoctorRow key={doctor.id} doctor={doctor} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DoctorRow({ doctor }) {
  const { name, departmentName, takesBookings, waitMinutes, status, isOpen } = doctor;
  return (
    <tr className="h-16.5 border-b border-line last:border-b-0">
      <th scope="row" className="pt-1 pr-5 font-bold">
        {name}
      </th>
      <td className="pt-1 pr-5">{takesBookings ? `${departmentName}, bookings` : departmentName}</td>
      <td className="pt-1 pr-5 font-semibold">{describeWait(waitMinutes)}</td>
      <td className="pt-1">
        <span
          className={`-ml-3 inline-block rounded-sm px-3 pt-1.5 pb-0.5 font-semibold ${isOpen ? '' : 'bg-brand-soft'}`}
        >
          {status}
        </span>
      </td>
    </tr>
  );
}

function describeWait(minutes) {
  if (minutes === null) return '–';
  return minutes === 0 ? 'No wait' : `${minutes} min`;
}
