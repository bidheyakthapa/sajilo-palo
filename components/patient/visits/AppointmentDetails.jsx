import { CancelAppointment } from '@/components/patient/visits/CancelAppointment';
import { sayWhoIsAway } from '@/components/patient/visits/describeUpcoming';
import { DoctorWeek } from '@/components/patient/visits/DoctorWeek';
import { Button } from '@/components/ui/Button';
import { Ticket } from '@/components/ui/Ticket';
import { formatShortDate, formatTime } from '@/lib/time/clock';

/** One visit to come as a ticket, with what the patient can do about it. */
export function AppointmentDetails({ appointment, onCancelled }) {
  const { id, startsAt, yearNote, feeNote, isDoctorAway, isReportMissing, doctorName, doctorWeek } =
    appointment;
  const changePath = `/patient/appointments/${id}/change`;

  return (
    <>
      <Ticket bottom={<span className="font-semibold">{feeNote}</span>}>
        {describePlace(appointment)}
        <span className="mt-3 block text-welcome leading-[0.95] font-extrabold">
          {formatShortDate(startsAt)}
          {yearNote}
          <br />
          {formatTime(startsAt)}
        </span>
      </Ticket>
      {isDoctorAway && (
        <p role="alert" className="mt-4 font-semibold text-danger">
          {sayWhoIsAway(appointment)}
        </p>
      )}
      {isReportMissing && (
        <p className="mt-4 font-semibold">
          Your report is not ready yet. Your time is kept, and you can change the day.
        </p>
      )}
      <div className="flex flex-col gap-4.5 pt-5 pb-2">
        {doctorWeek && <DoctorWeek doctorName={doctorName} week={doctorWeek} />}
        <Button look={isDoctorAway ? 'primary' : 'soft'} size="medium" href={changePath}>
          {isDoctorAway ? 'Pick another time' : 'Change the day'}
        </Button>
        <CancelAppointment appointment={appointment} onCancelled={onCancelled} />
      </div>
    </>
  );
}

function describePlace({ patientName, doctorName, departmentName, roomName, isDoctorAway }) {
  const who = doctorName ? `with ${doctorName}` : departmentName;
  const room = roomName && !isDoctorAway ? ` in ${roomName}` : '';
  return `${patientName}, ${who}${room}`;
}
