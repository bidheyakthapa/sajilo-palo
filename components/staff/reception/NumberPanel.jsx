import { useState } from 'react';
import { KnownPatientForm } from '@/components/staff/reception/KnownPatientForm';
import { NewPatientForm } from '@/components/staff/reception/NewPatientForm';

/** The right side of reception: a number for a new patient, or for one who was found. */
export function NumberPanel({ patient, onDone, onReportReady, onForgetPatient }) {
  // A new key makes an empty form after each patient.
  const [formNumber, setFormNumber] = useState(0);

  function finish(number) {
    setFormNumber((current) => current + 1);
    onForgetPatient();
    onDone(number);
  }

  return (
    <section className="flex flex-col gap-4 lg:border-l lg:border-line lg:pl-11">
      {patient ? (
        <KnownPatientForm
          key={patient.patientId}
          patient={patient}
          onDone={finish}
          onReportReady={onReportReady}
          onCancel={onForgetPatient}
        />
      ) : (
        <NewPatientForm key={formNumber} onDone={finish} />
      )}
    </section>
  );
}
