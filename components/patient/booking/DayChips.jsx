import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { formatMonth, formatShortDay } from '@/lib/time/clock';

const DAYS_AT_FIRST = 4;

/** The days that have a free time, under their month. A day with a `fee` shows it. */
export function DayChips({ days, chosenDate, onChoose }) {
  const [showsAll, setShowsAll] = useState(false);
  const shownDays = showsAll ? days : days.slice(0, DAYS_AT_FIRST);
  const months = [...new Set(shownDays.map(({ date }) => formatMonth(date)))];

  return (
    <div className="flex flex-col gap-3">
      {months.map((month) => (
        <fieldset key={month}>
          <legend className="mb-1.5 text-label font-semibold">{month}</legend>
          <div className="grid grid-cols-4 gap-2">
            {shownDays
              .filter(({ date }) => formatMonth(date) === month)
              .map((day) => (
                <DayChip
                  key={day.date}
                  day={day}
                  chosen={day.date === chosenDate}
                  onClick={() => onChoose(day.date)}
                />
              ))}
          </div>
        </fieldset>
      ))}
      {shownDays.length < days.length && (
        <Button look="soft" size="small" onClick={() => setShowsAll(true)}>
          Show more days
        </Button>
      )}
    </div>
  );
}

function DayChip({ day, ...chipProps }) {
  const [weekday, number] = formatShortDay(day.date).split(' ');
  return (
    <Chip size="tall" {...chipProps}>
      <span className="leading-none">{weekday}</span>
      <span className="text-title leading-none font-extrabold">{number}</span>
      {day.fee !== undefined && (
        <span className="pb-1 text-hint leading-none">
          {day.fee === 0 ? 'Free' : `Rs ${day.fee}`}
        </span>
      )}
    </Chip>
  );
}
