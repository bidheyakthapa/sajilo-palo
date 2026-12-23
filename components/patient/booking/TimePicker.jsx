import { useState } from 'react';
import toast from 'react-hot-toast';
import { DayChips } from '@/components/patient/booking/DayChips';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { formatTime } from '@/lib/time/clock';
import { splitDay } from '@/lib/time/partsOfDay';

/**
 * Chooses a day, then morning or afternoon, and then a time. Only the times of one part show, so
 * nobody has to search a long list. `value` is the chosen time, or undefined. A time when the
 * patient has another visit is faded, and a tap says which one. `errorId` is the id of the message
 * that no time is chosen, when there is one.
 */
export function TimePicker({ days, value, onChange, errorId }) {
  const [chosenDate, setChosenDate] = useState(null);
  const [chosenPart, setChosenPart] = useState(null);
  // The chosen day can fill up while the person looks at it. Then the first day takes its place.
  const day = days.find(({ date }) => date === chosenDate) ?? days[0];
  const parts = splitDay(day.times);
  const part = parts.find(({ name }) => name === chosenPart) ?? findFirstPart(parts, day.clashes);

  // A new day or part hides the chosen time, so it is no longer chosen.
  function show(choose, choice) {
    choose(choice);
    onChange(undefined);
  }

  function chooseTime(time) {
    if (day.clashes[time]) toast.error(day.clashes[time]);
    else onChange(time);
  }

  return (
    <div className="flex flex-col gap-5 low:gap-3">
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
            onChange={(name) => show(setChosenPart, name)}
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

/** The part with the first time that the patient can take. */
function findFirstPart(parts, clashes) {
  return parts.find(({ times }) => times.some((time) => !clashes[time])) ?? parts[0];
}
