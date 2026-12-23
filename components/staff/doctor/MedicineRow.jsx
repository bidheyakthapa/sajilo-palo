import { useId } from 'react';
import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';
import { MEDICINE_DAYS } from '@/lib/validation/consultation';

const TIMES = [
  { key: 'morning', label: 'Morning' },
  { key: 'day', label: 'Day' },
  { key: 'night', label: 'Night' },
];

/** When to take one medicine, and for how many days. */
export function MedicineRow({ name, medicine, error, onChange }) {
  const errorId = useId();
  return (
    <div
      role="group"
      aria-label={name}
      aria-describedby={error ? errorId : undefined}
      className="border-t-3 border-ink py-2 pr-2 pl-4.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <strong className="grow basis-32 pt-1 text-small">{name}</strong>
        {TIMES.map(({ key, label }) => (
          <Chip
            key={key}
            chosen={medicine[key]}
            onClick={() => onChange({ [key]: !medicine[key] })}
          >
            {label}
          </Chip>
        ))}
        <label className="flex items-center gap-2 text-label font-semibold">
          for
          <select
            value={medicine.days}
            onChange={(event) => onChange({ days: Number(event.target.value) })}
            className="h-12 rounded-md border border-field-edge bg-white px-2 pt-1"
          >
            {MEDICINE_DAYS.map((days) => (
              <option key={days} value={days}>
                {days === 1 ? '1 day' : `${days} days`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
