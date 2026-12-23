import { useState } from 'react';
import { CallButtons } from '@/components/staff/counter/CallButtons';
import { describeAfterSample } from '@/components/staff/counter/describeAfterSample';
import { ReportDayChips } from '@/components/staff/counter/ReportDayChips';
import { useDeskForm } from '@/components/staff/counter/useDeskForm';
import { firstName } from '@/lib/firstName';
import { sampleSchema } from '@/lib/validation/report';

/** What the lab does with the called patient: take each sample, and say when the report comes. */
export function LabWork({ current, send, isBusy }) {
  const { tests, today, lastDay, doctorName, medicines } = current.work;
  const [days, setDays] = useState(() => tests.map(({ usualDay }) => usualDay));
  const { errors, finish, clearErrors } = useDeskForm({
    schema: sampleSchema,
    path: '/api/lab/sample',
    send,
  });

  function changeDay(changedIndex, day) {
    clearErrors();
    setDays(days.map((old, index) => (index === changedIndex ? day : old)));
  }

  function takeSamples() {
    finish({
      stopId: current.stopId,
      tests: tests.map(({ orderId }, index) => ({ orderId, expectedOn: days[index] })),
    });
  }

  const name = firstName(current.patientName);
  return (
    <>
      {tests.map((test, index) => (
        <div key={test.orderId} className="flex flex-col gap-6.5">
          <div className="leading-tight">
            <p className="text-muted">Take a sample for</p>
            <p className="mt-1 text-entry font-bold">{test.name}</p>
          </div>
          <ReportDayChips
            today={today}
            lastDay={lastDay}
            usualDays={test.usualDays}
            value={days[index]}
            onChange={(day) => changeDay(index, day)}
            error={errors[`tests.${index}.expectedOn`]}
          />
        </div>
      ))}
      <p className="-mt-3.5 font-semibold">
        {describeAfterSample({ name, doctorName, today, days, medicines })}
      </p>
      <CallButtons
        current={current}
        send={send}
        isBusy={isBusy}
        finishLabel={tests.length === 1 ? 'Sample taken, call next' : 'Samples taken, call next'}
        onFinish={takeSamples}
      />
    </>
  );
}
