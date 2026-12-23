import { useEffect, useId } from 'react';
import toast from 'react-hot-toast';
import { TimePicker } from '@/components/patient/booking/TimePicker';
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';
import { useForm } from '@/lib/api/useForm';
import { formatShortDay, formatTime } from '@/lib/time/clock';

/**
 * Chooses a free time and saves it at `path`. `action` is the first word of the button, such as
 * 'Book', and `note` is a line above it. `onRefused` must load the free times again, because
 * someone else was quicker.
 */
export function ChooseTimeForm({ days, schema, path, values, action, note, onSuccess, onRefused }) {
  const form = useForm({
    schema,
    path,
    startValues: { ...values, startsAt: undefined },
    onSuccess,
    onError: handleError,
  });
  const { startsAt } = form.values;
  const problem = startsAt ? undefined : form.errors.startsAt;
  const errorId = useId();

  const isTaken = startsAt !== undefined && !form.isSending && !canTake(days, startsAt);

  // The list refreshes by itself, so the chosen time can go away before the button is pressed.
  useEffect(() => {
    if (!isTaken) return;
    form.change('startsAt', undefined);
    toast.error('That time is no longer free. Please pick another.');
  });

  function handleError(error) {
    // "Choose a time" stands above the button. A pop-up would cover the times.
    if (error.code === 'invalid_input') toast.remove();
    // After a lost connection the choice is still good, and only has to be sent again.
    if (error.status !== 409) return;
    form.change('startsAt', undefined);
    onRefused();
  }

  return (
    <form {...form.formProps} className="flex grow flex-col gap-5">
      <TimePicker
        days={days}
        value={startsAt}
        errorId={problem ? errorId : undefined}
        onChange={(time) => form.change('startsAt', time)}
      />
      <div className="sticky bottom-0 mt-auto border-t border-line bg-white pt-3 pb-2 low:pt-2">
        {(note || problem) && (
          <div className="mb-3 low:mb-1.5">
            {note && <p className="text-small">{note}</p>}
            <FieldError id={errorId}>{problem}</FieldError>
          </div>
        )}
        <Button type="submit" arrow disabled={form.isSending}>
          {startsAt ? `${action} ${formatShortDay(startsAt)}, ${formatTime(startsAt)}` : 'Choose a time'}
        </Button>
      </div>
    </form>
  );
}

function canTake(days, startsAt) {
  return days.some(({ times, clashes }) => times.includes(startsAt) && !clashes[startsAt]);
}
