import { useId, useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { FieldError } from '@/components/ui/FieldError';
import { addDays } from '@/lib/time/dates';

const QUICK_CHOICES = [0, 1, 2, 3, 5];

/**
 * Chooses the day when a report is ready. All days are texts such as '2026-12-27'.
 * `usualDays` is how long the test takes most of the time, so that day always has a chip.
 */
export function ReportDayChips({ today, lastDay, usualDays, value, onChange, error }) {
  const labelId = useId();
  const errorId = useId();
  const days = [...new Set([...QUICK_CHOICES, usualDays])].sort((a, b) => a - b);
  const isQuickChoice = days.some((count) => addDays(today, count) === value);
  const [isPicking, setIsPicking] = useState(!isQuickChoice);

  function choose(day) {
    setIsPicking(false);
    onChange(day);
  }

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={error ? errorId : undefined}>
      <p id={labelId} className="mb-2.5 text-muted">
        Report ready
      </p>
      <div className="flex flex-wrap gap-2">
        {days.map((count) => {
          const day = addDays(today, count);
          return (
            <Chip key={count} chosen={!isPicking && day === value} onClick={() => choose(day)}>
              {nameOfDay(count)}
            </Chip>
          );
        })}
        <Chip chosen={isPicking} onClick={() => setIsPicking(true)}>
          Pick a date
        </Chip>
      </div>
      {isPicking && (
        <div className="mt-3 max-w-60">
          <Field
            label="Date"
            type="date"
            min={today}
            max={lastDay}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

function nameOfDay(count) {
  if (count === 0) return 'Today';
  return count === 1 ? 'Tomorrow' : `In ${count} days`;
}
