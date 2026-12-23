import { ComeBackField } from '@/components/staff/doctor/ComeBackField';
import { MedicineRow } from '@/components/staff/doctor/MedicineRow';
import { NotesFields } from '@/components/staff/doctor/NotesFields';
import { PickList } from '@/components/staff/doctor/PickList';
import { ReportsOfVisit } from '@/components/staff/doctor/ReportsOfVisit';
import { SendToField } from '@/components/staff/doctor/SendToField';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { useSaveKey } from '@/components/staff/doctor/useSaveKey';
import { useVisitForm } from '@/components/staff/doctor/useVisitForm';
import { Button } from '@/components/ui/Button';
import { firstName } from '@/lib/firstName';
import { describeNextSteps } from '@/lib/nextSteps';

/** Everything the doctor writes and taps about one visit, saved with one button. */
export function VisitForm({ screen, draft, isSending, onSaved, onError }) {
  const { current, tests, medicines, status, today } = screen;
  const form = useVisitForm({ current, draft, onSaved, onError });
  const { values, errors, change, toggleTest, toggleMedicine, changeMedicine } = form;
  const saveKey = useSaveKey();
  // The second click of a quick pair on Start would tap whatever is under the pointer now.
  const hasJustOpened = useJustChanged(current.stopId);
  const nameOf = (id) => medicines.find((medicine) => medicine.id === id).name;

  const nextSteps = describeNextSteps({
    tests: tests.filter(({ id }) => values.testIds.includes(id)),
    hasMedicine: values.medicines.length > 0,
    sendTo: values.sendTo,
  });

  return (
    <form
      {...form.formProps}
      ref={saveKey}
      inert={hasJustOpened}
      className="flex grow flex-col gap-4.5"
    >
      <ReportsOfVisit reports={current.reports} />
      <NotesFields form={form} />
      <div className="grid gap-x-5 gap-y-4.5 md:grid-cols-2">
        <PickList
          title="Tests"
          items={tests.map(({ id, name, usualDays }) => ({
            id,
            name: usualDays > 0 ? `${name}, ${usualDays} days` : name,
          }))}
          chosenIds={values.testIds}
          onToggle={toggleTest}
        />
        <PickList
          title="Medicine"
          items={medicines}
          chosenIds={values.medicines.map(({ medicineId }) => medicineId)}
          onToggle={toggleMedicine}
        />
      </div>
      {values.medicines.map((medicine, index) => (
        <MedicineRow
          key={medicine.medicineId}
          name={nameOf(medicine.medicineId)}
          medicine={medicine}
          error={errors[`medicines.${index}`]}
          onChange={(part) => changeMedicine(medicine.medicineId, part)}
        />
      ))}
      <ComeBackField
        today={today}
        value={values.followUpAt}
        bookedAt={current.returnAt}
        error={errors.followUpAt}
        onChange={(startsAt) => change('followUpAt', startsAt)}
      />
      {(isSending || values.sendTo) && (
        <SendToField
          stopId={current.stopId}
          value={values.sendTo}
          error={errors.sendToId}
          onChange={form.chooseSendTo}
        />
      )}
      <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-white pb-3.5">
        <p className="border-t border-line pt-3">
          {firstName(current.name)} goes to <strong className="ml-1.5">{nextSteps}</strong>
        </p>
        <Button type="submit" keyHint="Ctrl + Enter" disabled={form.isSending}>
          {status === 'open' ? 'Save and call next' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
