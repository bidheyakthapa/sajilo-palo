import { Select } from '@/components/ui/Select';
import { formatClock } from '@/lib/time/formatHours';

/**
 * Chooses a time of day, such as '14:00', which is shown as '2:00'. A saved time that is not in
 * the list is added, so that it never looks like another one.
 */
export function TimeSelect({ times, value, prefix, onChange, ...selectProps }) {
  const all = times.includes(value) ? times : [...times, value].toSorted();
  return (
    <Select
      compact
      {...selectProps}
      options={all.map((time) => ({
        value: time,
        label: [prefix, formatClock(time)].filter(Boolean).join(' '),
      }))}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
