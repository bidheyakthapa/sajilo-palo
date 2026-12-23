import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { DayChips } from '@/components/patient/booking/DayChips';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { findOpenTimes } from '@/lib/shownTimes';
import { formatShortDay, formatTime } from '@/lib/time/clock';

/**
 * Chooses a day, then morning or afternoon, and then a time. Only the times of one part show, so
 * nobody has to search a long list. `value` is the chosen time, or undefined. A time when the
 * patient has another visit is faded, and a tap says which one. `errorId` is the id of the message
 * that no time is chosen, when there is one.
 */
export function TimePicker({ days, value, onChange, errorId }) {
  const [chosenDate, setChosenDate] = useState(days[0].date);
  const [wantedPart, setWantedPart] = useState(null);
  const { day, parts, part } = findOpenTimes(days, { time: value, date: chosenDate, wantedPart });

  // The open day can fill up while the person looks at it. Then the first day takes its place, and
  // a message says so. If a time was chosen, the form says that the time is gone.
  const [fullDate, setFullDate] = useState(null);
  if (!days.some(({ date }) => date === chosenDate)) {
    if (!value) setFullDate(chosenDate);
    setChosenDate(day.date);
  }
  useEffect(() => {
    if (fullDate) toast.error(`${formatShortDay(fullDate)} is full now. Please pick another day.`);
  }, [fullDate]);

  // A new day or part hides the chosen time, so it is no longer chosen.
  function show(choose, choice) {
    choose(choice);
    onChange(undefined);
  }

  function chooseTime(time) {
    if (day.clashes[time]) return toast.error(day.clashes[time]);
    setWantedPart(part.name); // if someone takes this time, the others of this part stay open
    onChange(time);
  }

  return (
    // The margin keeps a button above the bar at the bottom when the keyboard moves to it.
    <div className="flex flex-col gap-5 low:gap-3 [&_button]:scroll-mb-44">
      <DayChips days={days} chosenDate={day.date} onChoose={(date) => show(setChosenDate, date)} />
      <div className="flex flex-col gap-3 low:gap-2.5">
        {parts.length > 1 && (
          <ChoiceChips
            label="Time of day"
            hidesLabel
            size="large"
            columns={2}
            options={parts.map(({ name }) => ({ value: name, label: name }))}
            value={part.name}
            onChange={(name) => show(setWantedPart, name)}
          />
        )}
        <ChoiceChips
          label={part.name}
          hidesLabel={parts.length > 1}
          size="large"
          options={part.times.map((time) => ({
            value: time,
            label: formatTime(time),
            faded: time in day.clashes,
          }))}
          value={value}
          describedBy={errorId}
          onChange={chooseTime}
        />
      </div>
    </div>
  );
}
