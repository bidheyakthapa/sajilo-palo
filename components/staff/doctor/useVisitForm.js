import { useEffect, useState } from 'react';
import { useReturnTime } from '@/components/staff/doctor/useReturnTime';
import { keepNotes, readNotes } from '@/components/staff/doctor/savedNotes';
import { ApiError } from '@/lib/api/ApiError';
import { sendJson } from '@/lib/api/request';
import { useForm } from '@/lib/api/useForm';
import { BOOKED_ALREADY } from '@/lib/comeBack';
import { visitSchema } from '@/lib/validation/consultation';

export const NOT_SAVED = 'Not saved. Your notes are still here. Press Save again.';

const USUAL_DOSE = { morning: true, day: true, night: true, days: 3 };

/**
 * The form of one visit. It starts with `draft` when a saved visit was taken back, with the notes
 * from before a reload, or else with what is known: the medicine that waited for a report, and
 * the return visit that is booked already.
 * `isNotSaved` is true after a save that never reached the server, until the next one.
 * `sendTo` is the other department as { id, name, needsFee }. Only its id is sent.
 */
export function useVisitForm({ current, draft, onSaved, onError }) {
  const [startValues] = useState(() => draft ?? readNotes(current.stopId) ?? newVisit(current));
  const [isNotSaved, setIsNotSaved] = useState(false);
  const form = useForm({
    schema: visitSchema,
    path: '/api/consult/save',
    startValues,
    send: (...request) => {
      setIsNotSaved(false);
      return sendJson(...request).catch(sayNotSaved);
    },
    onSuccess: onSaved,
    onError: (error) => {
      setIsNotSaved(error.code === 'not_saved');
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

  return {
    ...form,
    isNotSaved,
    returnTime,
    toggleTest,
    toggleMedicine,
    changeMedicine,
    chooseSendTo,
  };
}

// "Try again" is not clear enough. A doctor may think that the page does it, and walk away.
function sayNotSaved(error) {
  throw error.code === 'no_connection' ? new ApiError(0, 'not_saved', NOT_SAVED) : error;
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
