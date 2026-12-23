import { useState } from 'react';
import { ChooseTimeForm } from '@/components/patient/booking/ChooseTimeForm';
import { VisitGone } from '@/components/patient/visits/VisitGone';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { isGone } from '@/lib/api/isGone';
import { useLiveData } from '@/lib/api/useLiveData';
import { timesOfChosenDoctor } from '@/lib/shownTimes';
import { formatShortDate, formatTime } from '@/lib/time/clock';
import { newTimeSchema } from '@/lib/validation/booking';

/**
 * The free times of a visit that has its own doctor, for the phone and for reception.
 * `timesPath` lists them, and `savePath` saves the chosen one. Someone whose doctor is away can
 * also choose another doctor. `isAtReception` leaves out what only helps a patient.
 * `renderTop` draws something above the times and receives them, or null while they load.
 */
export function VisitTimes({ timesPath, savePath, action, isAtReception, onSuccess, renderTop }) {
  const [doctorId, setDoctorId] = useState(null);
  const search = doctorId === null ? '' : `?doctorId=${doctorId}`;
  const { data, error, refresh } = useLiveData(`${timesPath}${search}`, { keepOldData: true });
  if (isGone(error)) return <VisitGone message={error.message} isAtReception={isAtReception} />;
  if (!data) return error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />;

  // On a slow connection, the times of the doctor before are still here for a while.
  const times = timesOfChosenDoctor(data, doctorId);

  return (
    <div className="flex grow flex-col gap-5 low:gap-1.5">
      <ConnectionNotice error={error} />
      {renderTop?.(times)}
      <Introduction times={data} />
      {data.doctors.length > 1 && (
        <ChoiceChips
          label="Doctor"
          columns={2}
          options={data.doctors.map(({ id, name }) => ({ value: id, label: name }))}
          value={doctorId ?? data.doctorId}
          onChange={setDoctorId}
        />
      )}
      {times ? (
        <Times
          // Another doctor has other times, so the form starts again.
          key={times.doctorId}
          times={times}
          action={action}
          savePath={savePath}
          isAtReception={isAtReception}
          onSuccess={onSuccess}
          onRefused={refresh}
        />
      ) : (
        <Loading />
      )}
    </div>
  );
}

function Introduction({ times }) {
  const { patientName, startsAt, yearNote, awayDoctorName } = times;
  const { doctorName, departmentName, doctors } = times;
  return (
    <div>
      <p>
        For {patientName}
        {startsAt && `, now ${formatShortDate(startsAt)}${yearNote}, ${formatTime(startsAt)}`}.
      </p>
      {awayDoctorName && (
        <p className="font-semibold text-danger">
          {awayDoctorName} is away. Pick another day, or another doctor.
        </p>
      )}
      {/* With several doctors, the chosen button below says whose times these are. */}
      {doctors.length < 2 && (
        <p className="mt-1 font-bold">
          Free times {doctorName ? `with ${doctorName}` : `in ${departmentName}`}
        </p>
      )}
    </div>
  );
}

function Times({ times, action, savePath, isAtReception, onSuccess, onRefused }) {
  if (times.days.length === 0) {
    return (
      <EmptyState title="No free times">
        There is nothing free in the next 30 days.{!isAtReception && ' Please ask at reception.'}
      </EmptyState>
    );
  }
  return (
    <ChooseTimeForm
      days={times.days}
      schema={newTimeSchema}
      path={savePath}
      values={{ doctorId: times.doctorId }}
      action={action}
      onSuccess={onSuccess}
      onRefused={onRefused}
    />
  );
}
