import { useRouter } from 'next/navigation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { AskReception } from '@/components/patient/join/AskReception';
import { DoctorAwayStep } from '@/components/patient/join/DoctorAwayStep';
import { ProblemStep } from '@/components/patient/join/ProblemStep';
import { forgetChoice, readChoice, saveChoice } from '@/components/patient/join/savedChoice';
import { ReportReadyStep } from '@/components/patient/join/ReportReadyStep';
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
    // This is a question and not a failure, so the next step asks it.
    if (error.code === 'report_ready') {
      toast.dismiss();
      return setStep('reportReady');
    }
    // The home page shows the number they already have.
    if (error.code === 'already_has_number') router.push('/patient');
    // The doctor went away after this page was loaded. The list knows it soon, and then asks.
    if (error.code === 'doctor_away') setStep('who');
  }

  function choosePerson(person) {
    setChoice({ person });
    if (person.isDoctorAway) setStep('doctorAway');
    else if (person.bookedAt) finishChoice({ person, clinic: bookedClinicOf(person) });
    else setStep('problem');
  }

  function finishChoice(newChoice) {
    setChoice(newChoice);
    saveChoice(newChoice);
    if (hasScanned) takeNumber(newChoice);
    else setStep('scan');
  }

  function takeNumber({ person, clinic, acceptsOtherDoctor = false, acceptsFee = false }) {
    const visit = { patientId: person.id, departmentId: clinic.id };
    const data = { ...visit, acceptsOtherDoctor, acceptsFee };
    run('/api/check-in', data, (answer) => {
      forgetChoice();
      setNumber(answer);
    });
  }

  if (number) return <YourNumber number={number} />;
  if (step === 'reception') return <AskReception onBack={() => setStep('problem')} />;
  if (step === 'doctorAway') {
    const { person } = choice;
    const newChoice = { person, clinic: bookedClinicOf(person), acceptsOtherDoctor: true };
    return (
      <DoctorAwayStep
        person={person}
        isBusy={isBusy}
        onOtherDoctor={() => finishChoice(newChoice)}
        onBack={() => setStep('who')}
      />
    );
  }
  if (step === 'reportReady') {
    return (
      <ReportReadyStep
        choice={choice}
        isBusy={isBusy}
        onNormalNumber={() => finishChoice({ ...choice, acceptsFee: true })}
        onBack={() => setStep('who')}
      />
    );
  }
  if (step === 'problem') {
    return (
      <ProblemStep
        patientId={choice.person.id}
        progress={hasScanned ? '2 of 2' : '2 of 3'}
        isBusy={isBusy}
        onChoose={(clinic) => finishChoice({ person: choice.person, clinic })}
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
        onContinue={() => takeNumber(choice)}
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

function bookedClinicOf({ bookedDepartmentId, bookedDepartmentName }) {
  return { id: bookedDepartmentId, name: bookedDepartmentName };
}
