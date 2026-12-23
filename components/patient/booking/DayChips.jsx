import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { formatMonth, formatShortDay } from '@/lib/time/clock';

const DAYS_AT_FIRST = 4;

/** The days that have a free time, under their month. A day with a `fee` shows it. */
export function DayChips({ days, chosenDate, onChoose }) {
  const [showsAll, setShowsAll] = useState(false);
  const shownDays = showsAll ? days : days.slice(0, DAYS_AT_FIRST);
  const months = [...new Set(shownDays.map(({ date }) => formatMonth(date)))];
  const hasMore = shownDays.length < days.length;

  return (
    <div className="flex flex-col gap-3">
      {months.map((month, index) => (
        <Month key={month} name={month} onShowMore={hasMore && index === 0 && (() => setShowsAll(true))}>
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
        </Month>
      ))}
    </div>
  );
}

/** The link is beside the name, so that it takes no space from the times below. */
function Month({ name, onShowMore, children }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <div className="flex items-center justify-between">
        <p id={id} className={`text-label font-semibold ${onShowMore ? '' : 'mb-1.5'}`}>
          {name}
        </p>
        {onShowMore && (
          <Button look="link" onClick={onShowMore}>
            Show more days
          </Button>
        )}
      </div>
      <div className="grid grid-cols-4 gap-2">{children}</div>
    </div>
  );
}

function DayChip({ day, ...chipProps }) {
  const [weekday, number] = formatShortDay(day.date).split(' ');
  return (
    <Chip size="tall" {...chipProps}>
      <span className="leading-none">{weekday}</span>
      <span className="text-title leading-none font-extrabold low:text-large low:leading-none">
        {number}
      </span>
      {day.fee !== undefined && (
        <span className="pb-1 text-hint leading-none">
          {day.fee === 0 ? 'Free' : `Rs ${day.fee}`}
        </span>
      )}
    </Chip>
  );
}
