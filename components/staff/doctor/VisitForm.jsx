import { ComeBackField } from '@/components/staff/doctor/ComeBackField';
import { MedicineRow } from '@/components/staff/doctor/MedicineRow';
import { NextStepsLine } from '@/components/staff/doctor/NextStepsLine';
import { NotesFields } from '@/components/staff/doctor/NotesFields';
import { PickList } from '@/components/staff/doctor/PickList';
import { ReportsOfVisit } from '@/components/staff/doctor/ReportsOfVisit';
import { SendToField } from '@/components/staff/doctor/SendToField';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { useSaveBar } from '@/components/staff/doctor/useSaveBar';
import { useSaveKey } from '@/components/staff/doctor/useSaveKey';
import { NOT_CHECKED, useVisitForm } from '@/components/staff/doctor/useVisitForm';
import { Button } from '@/components/ui/Button';
import { describeNextSteps } from '@/lib/nextSteps';

/** Everything the doctor writes and taps about one visit, saved with one button. */
export function VisitForm({ screen, draft, isSending, onSaved, onError }) {
  const { current, tests, medicines, status, today } = screen;
  const form = useVisitForm({ current, draft, onSaved, onError });
  const { values, errors, change, toggleTest, toggleMedicine, changeMedicine } = form;
  // The second click of a quick pair on Start would tap whatever is under the pointer now.
  const hasJustOpened = useJustChanged(current.stopId);
  const saveKey = useSaveKey(hasJustOpened);
  const { bar, lastField, isMoreBelow } = useSaveBar();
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
      className="flex grow flex-col gap-4.5 laptop:gap-3 low:gap-2"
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
        ref={lastField}
        today={today}
        values={values}
        bookedAt={current.returnAt}
        error={errors.followUpAt}
        returnTime={form.returnTime}
      />
      {(isSending || values.sendTo) && (
        <SendToField
          stopId={current.stopId}
          value={values.sendTo}
          error={errors.sendToId}
          onChange={form.chooseSendTo}
        />
      )}
      {/* What is behind this bar fades out above it, so it looks like more and not cut off. */}
      <div
        ref={bar}
        className="sticky bottom-0 mt-auto flex flex-col gap-3 border-t border-line bg-white pt-3 pb-3.5 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-linear-to-t before:from-white before:to-transparent laptop:gap-2 laptop:pt-2 laptop:pb-2 md:low:flex-row md:low:items-center md:low:gap-6 md:low:*:flex-1"
      >
        <div>
          <NextStepsLine
            name={current.name}
            nextSteps={nextSteps}
            values={values}
            today={today}
            isFinding={form.returnTime.isFinding}
            isMoreBelow={isMoreBelow}
          />
          {form.isNotChecked && (
            <p role="alert" className="font-semibold text-danger">
              {NOT_CHECKED}
            </p>
          )}
        </div>
        <Button type="submit" keyHint="Ctrl + Enter" disabled={form.isSending}>
          {status === 'open' ? 'Save and call next' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
