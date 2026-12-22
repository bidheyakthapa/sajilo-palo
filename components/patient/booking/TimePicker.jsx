import { useState } from 'react';
import toast from 'react-hot-toast';
import { DayChips } from '@/components/patient/booking/DayChips';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { clockInNepal, formatTime } from '@/lib/time/clock';

const NOON = '12:00:00';

/**
 * Chooses a day and then a time. `value` is the chosen time, or undefined. A time when the
 * patient has another visit is faded, and a tap says which one.
 */
export function TimePicker({ days, value, onChange }) {
  const [chosenDate, setChosenDate] = useState(null);
  // The chosen day can fill up while the person looks at it. Then the first day takes its place.
  const day = days.find(({ date }) => date === chosenDate) ?? days[0];
  const options = day.times.map((time) => ({
    value: time,
    label: formatTime(time),
    faded: time in day.clashes,
  }));

  function chooseDay(date) {
    setChosenDate(date);
    onChange(undefined);
  }

  function chooseTime(time) {
    if (day.clashes[time]) toast.error(day.clashes[time]);
    else onChange(time);
  }

  return (
    <div className="flex flex-col gap-6.5">
      <DayChips days={days} chosenDate={day.date} onChoose={chooseDay} />
      <TimesOfDay
        label="Morning"
        options={options.filter((option) => clockInNepal(option.value) < NOON)}
        value={value}
        onChange={chooseTime}
      />
      <TimesOfDay
        label="Afternoon"
        options={options.filter((option) => clockInNepal(option.value) >= NOON)}
        value={value}
        onChange={chooseTime}
      />
    </div>
  );
}

function TimesOfDay(props) {
  return props.options.length > 0 && <ChoiceChips size="large" {...props} />;
}
