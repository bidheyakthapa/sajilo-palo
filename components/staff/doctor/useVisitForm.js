import { useEffect, useState } from 'react';
import { useReturnTime } from '@/components/staff/doctor/useReturnTime';
import { keepNotes, readNotes } from '@/components/staff/doctor/savedNotes';
import { useForm } from '@/lib/api/useForm';
import { BOOKED_ALREADY } from '@/lib/comeBack';
import { visitSchema } from '@/lib/validation/consultation';

const USUAL_DOSE = { morning: true, day: true, night: true, days: 3 };

/**
 * The form of one visit. It starts with `draft` when a saved visit was taken back, with the notes
 * from before a reload, or else with what is known: the medicine that waited for a report, and
 * the return visit that is booked already.
 * `sendTo` is the other department as { id, name, needsFee }. Only its id is sent.
 */
export function useVisitForm({ current, draft, onSaved, onError }) {
  const [startValues] = useState(() => draft ?? readNotes(current.stopId) ?? newVisit(current));
  const form = useForm({
    schema: visitSchema,
    path: '/api/consult/save',
    startValues,
    onSuccess: onSaved,
    onError: (error) => {
      returnTime.handleSaveError(error);
      onError(error);
    },
  });
  const { values, change } = form;
  const returnTime = useReturnTime({ values, change });

  useEffect(() => {
    keepNotes(values);
  }, [values]);

  function toggleTest(id) {
    const { testIds } = values;
    change(
      'testIds',
      testIds.includes(id) ? testIds.filter((other) => other !== id) : [...testIds, id],
    );
  }

  function toggleMedicine(id) {
    const others = values.medicines.filter(({ medicineId }) => medicineId !== id);
    const isChosen = others.length < values.medicines.length;
    change('medicines', isChosen ? others : [...others, { medicineId: id, ...USUAL_DOSE }]);
  }

  /** `part` is what changes, such as { night: false }. */
  function changeMedicine(id, part) {
    const update = (medicine) => (medicine.medicineId === id ? { ...medicine, ...part } : medicine);
    change('medicines', values.medicines.map(update));
  }

  function chooseSendTo(department) {
    change('sendTo', department);
    change('sendToId', department?.id ?? null);
  }

  return { ...form, returnTime, toggleTest, toggleMedicine, changeMedicine, chooseSendTo };
}

function newVisit({ stopId, keptMedicines, returnAt }) {
  return {
    stopId,
    patientSummary: '',
    privateNotes: '',
    testIds: [],
    medicines: keptMedicines,
    comeBack: returnAt ? BOOKED_ALREADY : 'none',
    followUpAt: returnAt,
    sendToId: null,
    sendTo: null,
  };
}
