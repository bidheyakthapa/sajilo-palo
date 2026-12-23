'use client';

import { useState } from 'react';
import { BookedScreen } from '@/components/patient/booking/BookedScreen';
import { TimeStep } from '@/components/patient/booking/TimeStep';
import { AskReception } from '@/components/patient/join/AskReception';
import { ProblemStep } from '@/components/patient/join/ProblemStep';
import { WhoStep } from '@/components/patient/join/WhoStep';
import { PatientPage } from '@/components/patient/PatientPage';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/**
 * "Book a time": who, what is the problem, when, and the booking itself.
 * With `chosen` as { patientId, clinic }, it starts at "when".
 */
export function BookingScreen({ chosen }) {
  const { data: people, error, refresh } = useLiveData('/api/family');
  const [step, setStep] = useState(chosen ? 'time' : 'who');
  const [personId, setPersonId] = useState(chosen?.patientId);
  const [clinic, setClinic] = useState(chosen?.clinic);
  const [booking, setBooking] = useState(null);

  // Someone who is not in this family is not found, and then the page asks who it is for.
  const person = people?.find(({ id }) => id === personId);

  if (booking) return <BookedScreen booking={booking} />;
  if (step === 'reception') return <AskReception onBack={() => setStep('problem')} />;
  if (step === 'time' && person) {
    return (
      <TimeStep
        person={person}
        clinic={clinic}
        onBooked={setBooking}
        onBack={() => setStep('problem')}
      />
    );
  }
  if (step === 'problem' && person) {
    return (
      <ProblemStep
        progress={`For ${person.name}, 1 of 2`}
        isForLater
        onChoose={(newClinic) => {
          setClinic(newClinic);
          setStep('time');
        }}
        onNotSure={() => setStep('reception')}
        onBack={() => setStep('who')}
      />
    );
  }
  if (people) {
    return (
      <WhoStep
        people={people}
        onChoose={({ id }) => {
          setPersonId(id);
          setStep('problem');
        }}
      />
    );
  }
  return (
    <PatientPage>
      <PageHeading title="Book a time" backHref="/patient" />
      {error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />}
    </PatientPage>
  );
}
