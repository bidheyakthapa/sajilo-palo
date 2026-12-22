'use client';

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { NoticeBar } from '@/components/staff/reception/NoticeBar';
import { NumberPanel } from '@/components/staff/reception/NumberPanel';
import { PrintedNumber } from '@/components/staff/reception/PrintedNumber';
import { VisitList } from '@/components/staff/reception/VisitList';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';
import { firstName } from '@/lib/firstName';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The reception desk: today's arrivals on the left, a new number on the right. */
export function ReceptionScreen() {
  const [search, setSearch] = useState('');
  const path = `/api/reception/visits?search=${encodeURIComponent(search.trim())}`;
  const { data, error, refresh } = useLiveData(path, { keepOldData: true });
  const { run, isBusy } = useAction({ onError: refresh });

  const [notice, setNotice] = useState(null); // { text, undo: { path, data, method } }
  const [printed, setPrinted] = useState(null);
  const [patient, setPatient] = useState(null); // someone we know, who gets a number on the right

  function showNumber(number) {
    const { ticketId, code, patientName, goTo } = number;
    const text = `${code} printed. Send ${firstName(patientName)} to ${goTo}.`;
    // The browser prints what is on the page now, so React must draw the number first.
    flushSync(() => {
      setPrinted(number);
      setNotice({ text, undo: { path: `/api/reception/tickets/${ticketId}/undo` } });
    });
    window.print();
    refresh();
  }

  function checkIn({ patientId, departmentId }) {
    run('/api/reception/check-in', { patientId, departmentId, hasCard: false }, showNumber);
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
      setNotice({
        text: `${code} is back in the line. Send ${firstName(patientName)} to ${goTo}.`,
      });
      refresh();
    });
  }

  function undo() {
    const { path: undoPath, data: sent, method } = notice.undo;
    const finish = () => {
      setNotice(null);
      refresh();
    };
    run(undoPath, sent, finish, method);
  }

  return (
    <>
      <div className="flex min-h-dvh flex-col print:hidden">
        <StaffHeader title="Reception">
          <a
            href="/screen/check-in"
            target="_blank"
            className="font-medium underline underline-offset-5"
          >
            Check-in code
          </a>
          <SignOutButton />
          {data && `${formatDayAndDate(data.now)}, ${formatTime(data.now)}`}
        </StaffHeader>
        <main className="grid grow gap-x-11 gap-y-10 px-6 pt-7.5 pb-8 lg:grid-cols-[1fr_424px] lg:px-10">
          <section className="flex min-w-0 flex-col gap-4">
            <VisitList
              search={search}
              onSearch={setSearch}
              visits={data?.visits}
              error={error}
              onRetry={refresh}
              isBusy={isBusy}
              onCheckIn={checkIn}
              onGiveNumber={setPatient}
              onCardSeen={markCardSeen}
              onPutBack={putBack}
            />
            {notice && (
              <NoticeBar text={notice.text} onUndo={notice.undo && undo} isBusy={isBusy} />
            )}
          </section>
          <NumberPanel
            patient={patient}
            onDone={showNumber}
            onForgetPatient={() => setPatient(null)}
          />
        </main>
      </div>
      {printed && <PrintedNumber number={printed} />}
    </>
  );
}
