import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useAction } from '@/lib/api/useAction';
import { firstName } from '@/lib/firstName';
import { formatShortDate, formatTime } from '@/lib/time/clock';

/**
 * Everything the buttons of reception do. `refresh` loads the list again.
 * `notice` is the message about the last action: { text, undo, isPrinted }. `printed` is the
 * number on the paper.
 */
export function useReceptionActions(refresh) {
  const { run, isBusy } = useAction({ onError: refresh });
  const [notice, setNotice] = useState(null);
  const [printed, setPrinted] = useState(null);

  function showNumber(number) {
    const { ticketId, code, patientName, goTo } = number;
    const text = `${code} printed. Send ${firstName(patientName)} to ${goTo}.`;
    const undo = { path: `/api/reception/tickets/${ticketId}/undo` };
    // The browser prints what is on the page now, so React must draw the number first.
    flushSync(() => {
      setPrinted(number);
      setNotice({ text, undo, isPrinted: true });
    });
    window.print();
    refresh();
  }

  function showBooking({ name }, startsAt) {
    const when = `${formatShortDate(startsAt)} at ${formatTime(startsAt)}`;
    setNotice({ text: `Booked. Tell ${firstName(name)} to come on ${when}. It is free.` });
    refresh();
  }

  function checkIn({ patientId, departmentId }, acceptsOtherDoctor = false) {
    const data = { patientId, departmentId, hasCard: false, acceptsOtherDoctor };
    run('/api/reception/check-in', data, showNumber);
  }

  function markCardSeen({ patientId, name }) {
    const data = { patientId };
    run('/api/reception/card', data, () => {
      const text = `Card saved. ${firstName(name)} is seen sooner.`;
      setNotice({ text, undo: { path: '/api/reception/card', data, method: 'DELETE' } });
      refresh();
    });
  }

  function putBack({ ticketId }) {
    run(`/api/reception/tickets/${ticketId}/put-back`, {}, ({ code, patientName, goTo }) => {
      const text = `${code} is back in the line. Send ${firstName(patientName)} to ${goTo}.`;
      setNotice({ text });
      refresh();
    });
  }

  function undo() {
    const { path, data, method } = notice.undo;
    const finish = () => {
      setNotice(null);
      refresh();
    };
    run(path, data, finish, method);
  }

  return { notice, printed, isBusy, showNumber, showBooking, checkIn, markCardSeen, putBack, undo };
}
