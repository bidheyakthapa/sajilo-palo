import toast from 'react-hot-toast';
import { CallButtons } from '@/components/staff/counter/CallButtons';

/** What a payment window does with the called patient: collect, then mark it. */
export function PaymentWork({ current, send, isBusy }) {
  const { collectFor, amount } = current.work;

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
