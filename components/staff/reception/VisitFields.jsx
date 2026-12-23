import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatWait } from '@/lib/time/formatWait';

/** The end of both forms: the department, the card, and the button that prints the number. */
export function VisitFields({ form, hidesCard }) {
  const { values, errors, change, isSending } = form;
  const { data: clinics = [], error } = useLiveData('/api/clinics');
  const departments = clinics.map(({ id, name, waitMinutes }) => ({
    value: id,
    label: name,
    detail: waitMinutes === null ? 'Closed' : formatWait(waitMinutes),
  }));

  return (
    <>
      <ChoiceChips
        label="Department and wait now"
        options={departments}
        columns={2}
        value={values.departmentId}
        error={errors.departmentId ?? (clinics.length === 0 ? error?.message : undefined)}
        onChange={(departmentId) => change('departmentId', departmentId)}
      />
      {!hidesCard && (
        <Checkbox checked={values.hasCard} onChange={(hasCard) => change('hasCard', hasCard)}>
          Senior or disability card seen
        </Checkbox>
      )}
      {/* On a low screen the button stays in view, and the form scrolls under it. */}
      <div className="mt-auto bg-white lg:sticky lg:bottom-0 lg:py-2">
        <Button type="submit" keyHint="Enter" disabled={isSending}>
          <Printer aria-hidden="true" size={26} className="-mt-1.5 shrink-0" />
          Print number
        </Button>
      </div>
    </>
  );
}
