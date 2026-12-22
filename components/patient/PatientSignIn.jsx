'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CodeStep } from '@/components/patient/CodeStep';
import { NewPatientStep } from '@/components/patient/NewPatientStep';
import { PhoneStep } from '@/components/patient/PhoneStep';

const CODE_CANNOT_BE_USED = ['code_too_old', 'too_many_tries'];

/** The three steps of patient sign-in. The last one is only for a new phone number. */
export function PatientSignIn() {
  const router = useRouter();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [codeToShow, setCodeToShow] = useState('');
  const [code, setCode] = useState('');

  const goToPhone = () => setStep('phone');
  // `replace` keeps the empty sign-in form out of the Back button's way.
  const goHome = () => router.replace('/patient');

  // The message is already in a toast. The phone step is where a new code is made.
  function handleCodeError(error) {
    if (CODE_CANNOT_BE_USED.includes(error.code)) goToPhone();
  }

  function handleCodeSent(answer) {
    setPhone(answer.phone);
    setCodeToShow(answer.codeToShow);
    setStep('code');
  }

  function handleCodeAccepted({ isNewPhone }, sent) {
    if (!isNewPhone) return goHome();
    setCode(sent.code);
    setStep('details');
  }

  if (step === 'phone') return <PhoneStep phone={phone} onSuccess={handleCodeSent} />;
  if (step === 'code') {
    return (
      <CodeStep
        phone={phone}
        codeToShow={codeToShow}
        onSuccess={handleCodeAccepted}
        onError={handleCodeError}
        onBack={goToPhone}
      />
    );
  }
  return (
    <NewPatientStep
      phone={phone}
      code={code}
      onSuccess={goHome}
      onError={handleCodeError}
      onBack={goToPhone}
    />
  );
}
