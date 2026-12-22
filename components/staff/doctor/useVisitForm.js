import { getJson } from '@/lib/api/request';
import { useForm } from '@/lib/api/useForm';
import { dateInNepal } from '@/lib/time/clock';
import { visitSchema } from '@/lib/validation/consultation';

const USUAL_DOSE = { morning: true, day: true, night: true, days: 3 };

/**
 * The form of one visit. It starts empty, with the medicine that waited for a report, or with
 * `draft` when a saved visit was taken back.
 * `sendTo` is the other department as { id, name, needsFee }. Only its id is sent.
 */
export function useVisitForm({ current, draft, onSaved, onError }) {
  const form = useForm({
    schema: visitSchema,
    path: '/api/consult/save',
    startValues: draft ?? {
      stopId: current.stopId,
      patientSummary: '',
      privateNotes: '',
      testIds: [],
      medicines: current.keptMedicines,
      followUpAt: null,
      sendToId: null,
      sendTo: null,
    },
    onSuccess: onSaved,
    onError: (error) => {
      if (error.code === 'time_taken') showNewTime();
      onError(error);
    },
  });
  const { values, change } = form;

  /** The message says that the time was taken, and the form then shows the new one to save. */
  async function showNewTime() {
    const fromDate = dateInNepal(values.followUpAt);
    const path = `/api/consult/free-time?from=${fromDate}`;
    const { startsAt } = await getJson(path).catch(() => ({ startsAt: null }));
    change('followUpAt', startsAt);
  }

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

  return { ...form, toggleTest, toggleMedicine, changeMedicine, chooseSendTo };
}
