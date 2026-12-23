import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useReturnTime } from '@/components/staff/doctor/useReturnTime';
import { keepNotes, readNotes } from '@/components/staff/doctor/savedNotes';
import { ApiError } from '@/lib/api/ApiError';
import { sendJson } from '@/lib/api/request';
import { useForm } from '@/lib/api/useForm';
import { BOOKED_ALREADY } from '@/lib/comeBack';
import { visitSchema } from '@/lib/validation/consultation';

// The server may have saved it before the answer got lost. Pressing Save again is always safe.
export const NOT_CHECKED =
  'We could not check if it was saved. Your notes are still here. Press Save again.';

const USUAL_DOSE = { morning: true, day: true, night: true, days: 3 };

/**
 * The form of one visit. It starts with `draft` when a saved visit was taken back, with the notes
 * from before a reload, or else with what is known: the medicine that waited for a report, and
 * the return visit that is booked already.
 * `isNotChecked` is true after a save whose answer got lost, until the next one.
 * `sendTo` is the other department as { id, name, needsFee }. Only its id is sent.
 */
export function useVisitForm({ current, draft, onSaved, onError }) {
  const [startValues] = useState(() => draft ?? readNotes(current.stopId) ?? newVisit(current));
  const { sendVisit, problem, setProblem } = useLostAnswer();
  const form = useForm({
    schema: visitSchema,
    path: '/api/consult/save',
    startValues,
    send: sendVisit,
    onSuccess: onSaved,
    onError: (error) => {
      setProblem(error.status === 0 ? error.code : null);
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
    isNotChecked: problem === 'not_checked',
    returnTime,
    toggleTest,
    toggleMedicine,
    changeMedicine,
    chooseSendTo,
  };
}

/**
 * Sends a visit when the connection is bad. The screen may show the next patient before an answer
 * is given up, because the visit was saved. A message about it must never stand above that patient.
 */
function useLostAnswer() {
  const [problem, setProblem] = useState(null); // the code of a lost answer
  const isOpen = useRef(false);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  useEffect(() => (problem ? () => toast.dismiss() : undefined), [problem]);

  async function sendVisit(...request) {
    setProblem(null);
    try {
      return await sendJson(...request);
    } catch (error) {
      if (error.status !== 0) throw error;
      // This form is gone, so nobody waits for the answer any more. It never comes.
      if (!isOpen.current) return new Promise(() => {});
      throw error.code === 'no_connection' ? new ApiError(0, 'not_checked', NOT_CHECKED) : error;
    }
  }

  return { sendVisit, problem, setProblem };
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
