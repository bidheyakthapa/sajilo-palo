import { TokenCode } from '@/components/ui/TokenCode';

/** The called patient: the number as big as possible, the name, and one line about them. */
export function PatientBlock({ patient }) {
  const { code, patientName, work } = patient;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2.5 rounded-button bg-brand-soft px-7.5 pt-12.5 pb-5">
      <TokenCode>{code}</TokenCode>
      <div className="leading-tight sm:text-right">
        <h1 className="text-large font-bold">
          {work.age === undefined ? patientName : `${patientName}, ${work.age}`}
        </h1>
        <p>{work.then}</p>
      </div>
    </div>
  );
}
