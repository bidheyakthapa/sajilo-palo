import { roundWait } from '@/lib/time/formatWait';

/** The wait, the ticket fee and the doctors of one department. */
export function DepartmentDetails({ department }) {
  const { waitMinutes, problem, ticketFee, doctors } = department;

  return (
    <>
      <div className="flex items-end justify-between gap-4 pt-6 pb-4">
        <div>
          <p className="font-medium">Wait now</p>
          <Wait minutes={waitMinutes} />
        </div>
        <div className="shrink-0 text-right">
          <p className="font-medium">Ticket</p>
          <p className="text-heading font-bold">{ticketFee === 0 ? 'Free' : `Rs ${ticketFee}`}</p>
        </div>
      </div>
      {problem && <p className="pb-4 text-small text-muted">{problem}</p>}
      <ul className="mb-6">
        {doctors.map((doctor) => (
          <DoctorRow key={doctor.id} doctor={doctor} />
        ))}
      </ul>
    </>
  );
}

function Wait({ minutes }) {
  if (minutes === null) return <p className="text-heading font-bold">No walk-ins</p>;
  if (roundWait(minutes) === 0) return <p className="text-title font-extrabold">No wait</p>;
  return (
    <p className="-ml-0.5 text-place leading-[0.9] font-extrabold">
      {roundWait(minutes)}
      <span className="text-heading tracking-normal"> min</span>
    </p>
  );
}

function DoctorRow({ doctor }) {
  return (
    <li className="flex items-center gap-3 border-t border-line pt-3 pb-2 leading-tight">
      <div className="grow">
        <p className="text-button font-bold">{doctor.name}</p>
        <p className="text-small text-muted">{doctor.detail}</p>
      </div>
      <p className={`shrink-0 font-semibold ${doctor.isHere ? '' : 'text-muted'}`}>
        {doctor.status}
      </p>
    </li>
  );
}
