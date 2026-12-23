import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';
import { Select } from '@/components/ui/Select';
import { TimeSelect } from '@/components/staff/admin/doctors/TimeSelect';
import { WEEKDAYS } from '@/lib/time/weekdays';
import { WORKING_TIMES } from '@/lib/validation/admin/doctor';

const USUAL_DAY = { roomId: '', startsAt: '10:00', endsAt: '14:00' };

/** The working days. Each one has its own room and hours, because these can differ by day. */
export function DayFields({ days, rooms, errors, onChange }) {
  function toggle(weekday) {
    const others = days.filter((day) => day.weekday !== weekday);
    if (others.length < days.length) return onChange(others);
    // Most doctors have the same room and hours on every day, so a new day copies the last one.
    const newDay = { ...(days.at(-1) ?? USUAL_DAY), weekday };
    return onChange([...others, newDay].toSorted((a, b) => a.weekday - b.weekday));
  }

  function changeDay(weekday, change) {
    onChange(days.map((day) => (day.weekday === weekday ? { ...day, ...change } : day)));
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 font-bold">Working days</legend>
      <div className="flex flex-wrap gap-2">
        {WEEKDAYS.map((name, weekday) => (
          <Chip
            key={name}
            aria-label={name}
            chosen={days.some((day) => day.weekday === weekday)}
            onClick={() => toggle(weekday)}
          >
            {name.slice(0, 3)}
          </Chip>
        ))}
      </div>
      <FieldError>{errors.days}</FieldError>
      {days.map((day, index) => (
        <DayRow
          key={day.weekday}
          day={day}
          rooms={rooms}
          errorOf={(name) => errors[`days.${index}.${name}`]}
          onChange={(change) => changeDay(day.weekday, change)}
        />
      ))}
    </fieldset>
  );
}

function DayRow({ day, rooms, errorOf, onChange }) {
  const name = WEEKDAYS[day.weekday];
  const roomOptions = rooms.map((room) => ({ value: room.id, label: room.name }));
  return (
    <div className="grid grid-cols-2 items-start gap-x-4 gap-y-2 border-t border-line pt-2 sm:grid-cols-[110px_1fr_1fr_1fr]">
      <p className="col-span-2 pt-3 font-semibold sm:col-span-1">{name}</p>
      <div className="col-span-2 sm:col-span-1">
        <Select
          compact
          label={`Room on ${name}`}
          options={[{ value: '', label: 'Choose a room' }, ...roomOptions]}
          value={day.roomId}
          error={errorOf('roomId')}
          onChange={(event) => onChange({ roomId: Number(event.target.value) || '' })}
        />
      </div>
      <TimeSelect
        label={`Start on ${name}`}
        prefix="From"
        times={WORKING_TIMES}
        value={day.startsAt}
        error={errorOf('startsAt')}
        onChange={(startsAt) => onChange({ startsAt })}
      />
      <TimeSelect
        label={`End on ${name}`}
        prefix="to"
        times={WORKING_TIMES}
        value={day.endsAt}
        error={errorOf('endsAt')}
        onChange={(endsAt) => onChange({ endsAt })}
      />
    </div>
  );
}
