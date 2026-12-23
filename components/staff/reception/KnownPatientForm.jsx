import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { VisitFields } from '@/components/staff/reception/VisitFields';
import { useForm } from '@/lib/api/useForm';
import { receptionCheckInSchema } from '@/lib/validation/checkIn';

/** Gives a number to someone who was found by the search and has no booking today. */
export function KnownPatientForm({ patient, onDone, onReportReady, onCancel }) {
  const form = useForm({
    schema: receptionCheckInSchema,
    path: '/api/reception/check-in',
    startValues: { patientId: patient.patientId, departmentId: null, hasCard: false },
    onSuccess: onDone,
    onError(error) {
      if (error.code !== 'report_ready') return;
      toast.dismiss(); // a question and not a failure, so a dialog asks it
      onReportReady({ patientId: patient.patientId, departmentId: form.values.departmentId });
    },
  });

  // On a small screen the form is far below the list. Where it is visible, nothing moves.
  const formElement = useRef(null);
  useEffect(() => {
    // The braces matter. New browsers return a promise here, and React would call it as a clean-up.
    formElement.current.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <form {...form.formProps} ref={formElement} className="flex grow flex-col gap-4">
      <h2 className="text-subtitle font-bold">
        {patient.name}, {patient.age}
      </h2>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-12 self-start text-small font-medium underline underline-offset-5"
      >
        Add a new patient instead
      </button>
      <VisitFields form={form} hidesCard={patient.hasPriority} />
    </form>
  );
}
