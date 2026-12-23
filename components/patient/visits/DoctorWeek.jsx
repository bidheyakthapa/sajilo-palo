import { WEEKDAYS } from '@/lib/time/weekdays';

/** A bar for each day of the week. The dark ones are the days when the doctor works. */
export function DoctorWeek({ doctorName, week }) {
  const lastDay = Math.max(5, ...week.weekdays); // Saturday only shows if the doctor works then
  return (
    <div>
      <p className="mb-3">
        <strong>{doctorName} is here</strong> {week.hours}
      </p>
      <ul className="flex gap-1.5">
        {WEEKDAYS.slice(0, lastDay + 1).map((name, weekday) => (
          <WeekdayBar key={name} name={name} isWorking={week.weekdays.includes(weekday)} />
        ))}
      </ul>
    </div>
  );
}

function WeekdayBar({ name, isWorking }) {
  return (
    <li className={`flex-1 text-center text-small ${isWorking ? 'font-bold' : 'text-muted'}`}>
      <span aria-hidden="true">{name.slice(0, 3)}</span>
      <span className="sr-only">{`${name}, ${isWorking ? 'here' : 'not here'}`}</span>
      <span aria-hidden="true" className={`block h-2.5 ${isWorking ? 'bg-ink' : 'bg-line'}`} />
    </li>
  );
}
