import { useState } from 'react';
import { flushSync } from 'react-dom';
import toast from 'react-hot-toast';
import { useAction } from '@/lib/api/useAction';
import { firstName } from '@/lib/firstName';
import { formatShortDate, formatTime } from '@/lib/time/clock';

/**
 * Everything the buttons of reception do. `refresh` loads the list again.
 * `notice` is the message about the last action: { text, undo, isPrinted }. `printed` is the
 * number on the paper. `offer` is a visit that would cost a fee although a free one waits.
 */
export function useReceptionActions(refresh) {
  const { run, isBusy } = useAction({ onError: refresh });
  const [notice, setNotice] = useState(null);
  const [printed, setPrinted] = useState(null);
  const [offer, offerReport] = useState(null);

  function showNumber(number, note = '') {
    const { ticketId, code, patientName, goTo } = number;
    const text = `${note}${code} printed. Send ${firstName(patientName)} to ${goTo}.`;
    const undo = { path: `/api/reception/tickets/${ticketId}/undo` };
    // The browser prints what is on the page now, so React must draw the number first.
    flushSync(() => {
      setPrinted(number);
      setNotice({ text, undo, isPrinted: true });
    });
    window.print();
    refresh();
  }

  /** Someone who came for their report. The time on the button may have gone to someone else. */
  function showReturn(number, expectedTime) {
    const isLater = number.startsAt !== expectedTime;
    const [taken, given] = [expectedTime, number.startsAt].map(formatTime);
    showNumber(number, isLater ? `${taken} was just taken. The time is now ${given}. ` : '');
  }

  function showBooking({ name }, startsAt) {
    const when = `${formatShortDate(startsAt)} at ${formatTime(startsAt)}`;
    setNotice({ text: `Booked. Tell ${firstName(name)} to come on ${when}. It is free.` });
    refresh();
  }

  async function checkIn({ patientId, departmentId, acceptsOtherDoctor, acceptsFee }) {
    const visit = { patientId, departmentId, acceptsOtherDoctor, acceptsFee };
    const error = await run('/api/reception/check-in', { ...visit, hasCard: false }, showNumber);
    if (error?.code !== 'report_ready') return;
    toast.dismiss(); // a question and not a failure, so a dialog asks it
    offerReport(visit);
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
      const name = firstName(patientName);
      const text = goTo
        ? `${code} is back in the line. Send ${name} to ${goTo}.`
        : `The doctor of ${code} has gone home. Ask ${name} what they want.`;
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

  const actions = { showNumber, showReturn, showBooking, checkIn, markCardSeen, putBack, undo };
  return { ...actions, notice, printed, isBusy, offer, offerReport };
}
