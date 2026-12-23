import { useId } from 'react';
import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';
import { BOOKED_ALREADY, COME_BACK_CHOICES } from '@/lib/comeBack';
import { dateInNepal, formatDate } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';
import { lastDayToPlan, yearNote } from '@/lib/time/planAhead';

/**
 * When the patient comes back. The line above the Save button shows the time that it finds.
 * `returnTime` comes from useReturnTime. `bookedAt` is a return visit from earlier today, or null.
 */
export function ComeBackField({ ref, today, values, bookedAt, error, returnTime }) {
  const { comeBack, followUpAt } = values;
  const { choose, keepBooked, problem, isErrorOld } = returnTime;
  const headingId = useId();
  const bookedDate = bookedAt && `${formatDate(bookedAt)}${yearNote(bookedAt, today)}`;

  return (
    <div ref={ref} role="group" aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={headingId} className="mr-2 font-bold">
          Come back in
        </h2>
        {bookedAt && (
          <Chip
            chosen={comeBack === BOOKED_ALREADY}
            onClick={() => keepBooked(BOOKED_ALREADY, bookedAt)}
          >
            Keep {bookedDate}
          </Chip>
        )}
        {COME_BACK_CHOICES.map(({ value, label, days }) => (
          <Chip
            key={value}
            chosen={comeBack === value}
            onClick={() => choose(value, days && addDays(today, days))}
          >
            {label}
          </Chip>
        ))}
        {comeBack === 'date' && (
          <input
            type="date"
            aria-label="Date"
            min={addDays(today, 1)}
            max={lastDayToPlan(today)}
            defaultValue={followUpAt ? dateInNepal(followUpAt) : ''}
            onChange={(event) => choose('date', event.target.value)}
            className="h-12 rounded-md border border-field-edge px-3 pt-1 text-small"
          />
        )}
      </div>
      {bookedAt && comeBack !== BOOKED_ALREADY && (
        <p>The visit on {bookedDate} is cancelled when you save.</p>
      )}
      <FieldError>{problem ?? (isErrorOld ? null : error)}</FieldError>
    </div>
  );
}
