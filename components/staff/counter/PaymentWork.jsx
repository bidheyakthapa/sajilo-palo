import { TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { CallButtons } from '@/components/staff/counter/CallButtons';

/** What a payment window does with the called patient: collect, then mark it. */
export function PaymentWork({ current, send, isBusy }) {
  const { work, noDoctorLeft } = current;
  const { collectFor, amount } = work;

  function settle(status) {
    send('/api/payment', { stopId: current.stopId, status }, ({ code, goTo }) =>
      toast.success(`Send ${code} to ${goTo}.`),
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-5 leading-tight">
        <div>
          <p className="text-muted">Collect for</p>
          <p className="mt-1 text-entry font-bold">{collectFor}</p>
        </div>
        {amount !== null && <p className="text-ticket font-extrabold">Rs {amount}</p>}
      </div>
      {noDoctorLeft && (
        <p
          role="status"
          className="flex items-center gap-4 rounded-md border-2 border-ink px-5.5 py-3"
        >
          <TriangleAlert aria-hidden="true" size={30} className="shrink-0" />
          <span className="pt-1">{noDoctorLeft}</span>
        </p>
      )}
      <CallButtons
        current={current}
        send={send}
        isBusy={isBusy}
        finishLabel="Paid, call next"
        onFinish={() => settle('paid')}
        moreButtons={[{ label: 'No charge', onClick: () => settle('free') }]}
      />
    </>
  );
}
