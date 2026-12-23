import { Coffee, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FieldError } from '@/components/ui/FieldError';
import { Select } from '@/components/ui/Select';
import { TimeSelect } from '@/components/staff/admin/doctors/TimeSelect';
import { BREAK_LENGTHS, BREAK_TIMES } from '@/lib/validation/admin/doctor';

const NEW_BREAK = { label: 'Tea', startsAt: '11:30', minutes: 15 };
const LENGTHS = BREAK_LENGTHS.map((minutes) => ({ value: minutes, label: `${minutes} min` }));

/** The breaks of every working day. */
export function BreakFields({ breaks, errors, onChange }) {
  function changeBreak(index, change) {
    onChange(breaks.map((each, position) => (position === index ? { ...each, ...change } : each)));
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">Daily breaks</legend>
      <div className="flex items-center justify-between gap-3">
        <p aria-hidden="true" className="pt-1 font-bold">
          Daily breaks
        </p>
        <div>
          <Button look="outline" size="small" onClick={() => onChange([...breaks, NEW_BREAK])}>
            <Plus aria-hidden="true" size={20} className="-mt-1.5" />
            Add a break
          </Button>
        </div>
      </div>
      <FieldError>{errors.breaks}</FieldError>
      {breaks.map((each, index) => (
        <BreakRow
          key={index}
          number={index + 1}
          value={each}
          errorOf={(name) => errors[`breaks.${index}.${name}`]}
          onChange={(change) => changeBreak(index, change)}
          onRemove={() => onChange(breaks.filter((other) => other !== each))}
        />
      ))}
      <p className="border-t border-line pt-2 text-label text-muted">
        Waiting times include these breaks. Doctors can also start one from their own screen.
      </p>
    </fieldset>
  );
}

function BreakRow({ number, value, errorOf, onChange, onRemove }) {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-line pt-2">
      <Coffee aria-hidden="true" size={26} className="mt-2.5 shrink-0" />
      <div className="min-w-32 grow basis-32">
        <Field
          compact
          label={`Name of break ${number}`}
          value={value.label}
          error={errorOf('label')}
          onChange={(event) => onChange({ label: event.target.value })}
        />
      </div>
      <div className="w-36">
        <TimeSelect
          label={`Start of break ${number}`}
          times={BREAK_TIMES}
          value={value.startsAt}
          error={errorOf('startsAt')}
          onChange={(startsAt) => onChange({ startsAt })}
        />
      </div>
      <div className="w-32">
        <Select
          compact
          label={`Length of break ${number}`}
          options={LENGTHS}
          value={value.minutes}
          error={errorOf('minutes')}
          onChange={(event) => onChange({ minutes: Number(event.target.value) })}
        />
      </div>
      <Button look="danger" onClick={onRemove}>
        Remove
      </Button>
    </div>
  );
}
