import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';
import { getJson } from '@/lib/api/request';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

const CHOICES = [
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
];

/**
 * When the patient comes back. It asks the server for the first free time and shows it, so the
 * doctor sees what will be booked before saving. `value` is that time, or null. `bookedAt` is a
 * return visit from earlier today, which this one replaces.
 */
export function ComeBackField({ today, value, bookedAt, error, onChange }) {
  const [choice, setChoice] = useState(value ? 'kept' : 'none');
  const [problem, setProblem] = useState(null);
  const headingId = useId();
  const dateId = useId();

  async function choose(label, fromDate) {
    setChoice(label);
    setProblem(null);
    onChange(null);
    if (!fromDate) return;
    try {
      const { startsAt } = await getJson(`/api/consult/free-time?from=${fromDate}`);
      onChange(startsAt);
      if (!startsAt) setProblem('No free time in the next 60 days.');
    } catch (failure) {
      setProblem(failure.message);
      toast.error(failure.message);
    }
  }

  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-bold">
        Come back in
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <Chip chosen={choice === 'none'} onClick={() => choose('none')}>
          No need
        </Chip>
        {CHOICES.map(({ label, days }) => (
          <Chip
            key={label}
            chosen={choice === label}
            onClick={() => choose(label, addDays(today, days))}
          >
            {label}
          </Chip>
        ))}
        <Chip chosen={choice === 'date'} onClick={() => choose('date')}>
          Pick a date
        </Chip>
        {choice === 'date' && (
          <label htmlFor={dateId} className="flex items-center">
            <span className="sr-only">Date</span>
            <input
              id={dateId}
              type="date"
              min={addDays(today, 1)}
              onChange={(event) => choose('date', event.target.value)}
              className="h-12 rounded-md border border-field-edge px-3 pt-1 text-small"
            />
          </label>
        )}
      </div>
      {value && (
        <p role="status">
          {value === bookedAt ? 'Booked already for' : 'Books'} <strong>{describe(value)}</strong>
        </p>
      )}
      {bookedAt && value !== bookedAt && <p>Cancels the visit on {describe(bookedAt)}</p>}
      <FieldError>{error ?? problem}</FieldError>
    </div>
  );
}

function describe(time) {
  return `${formatDayAndDate(time)}, ${formatTime(time)}`;
}
