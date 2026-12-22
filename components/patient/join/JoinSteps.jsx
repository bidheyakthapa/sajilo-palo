import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AskReception } from '@/components/patient/join/AskReception';
import { ProblemStep } from '@/components/patient/join/ProblemStep';
import { forgetChoice, readChoice, saveChoice } from '@/components/patient/join/savedChoice';
import { ScanStep } from '@/components/patient/join/ScanStep';
import { WhoStep } from '@/components/patient/join/WhoStep';
import { YourNumber } from '@/components/patient/join/YourNumber';
import { useAction } from '@/lib/api/useAction';

/** The steps of taking a number: who, what is the problem, scan, and the number itself. */
export function JoinSteps({ people, hasScanned }) {
  const router = useRouter();
  const [choice, setChoice] = useState(() => (hasScanned ? readChoice(people) : null));
  const [step, setStep] = useState(choice ? 'scan' : 'who');
  const [number, setNumber] = useState(null);
  const { run, isBusy } = useAction({ onError: handleError });

  function handleError(error) {
    // The scan can run out while they choose. Then the choice must wait for the next one.
    if (error.code === 'scan_first') return setStep('scan');
    forgetChoice();
    // The home page shows the number they already have.
    if (error.code === 'already_has_number') router.push('/patient');
  }

  function choosePerson(person) {
    setChoice({ person });
    if (!person.bookedAt) return setStep('problem');
    chooseClinic(person, { id: person.bookedDepartmentId, name: person.bookedDepartmentName });
  }

  function chooseClinic(person, clinic) {
    setChoice({ person, clinic });
    saveChoice({ person, clinic });
    if (hasScanned) takeNumber(person, clinic);
    else setStep('scan');
  }

  function takeNumber(person, clinic) {
    const data = { patientId: person.id, departmentId: clinic.id };
    run('/api/check-in', data, (answer) => {
      forgetChoice();
      setNumber(answer);
    });
  }

  if (number) return <YourNumber number={number} />;
  if (step === 'reception') return <AskReception onBack={() => setStep('problem')} />;
  if (step === 'problem') {
    return (
      <ProblemStep
        progress={hasScanned ? '2 of 2' : '2 of 3'}
        isBusy={isBusy}
        onChoose={(clinic) => chooseClinic(choice.person, clinic)}
        onNotSure={() => setStep('reception')}
        onBack={() => setStep('who')}
      />
    );
  }
  if (step === 'scan') {
    return (
      <ScanStep
        choice={choice}
        hasScanned={hasScanned}
        isBusy={isBusy}
        onContinue={() => takeNumber(choice.person, choice.clinic)}
        onBack={() => setStep('who')}
      />
    );
  }
  return (
    <WhoStep
      people={people}
      progress={hasScanned ? '1 of 2' : '1 of 3'}
      isBusy={isBusy}
      onChoose={choosePerson}
    />
  );
}
