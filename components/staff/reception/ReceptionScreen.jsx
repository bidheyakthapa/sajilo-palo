'use client';

import { useState } from 'react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { DoctorAwayDialog } from '@/components/staff/reception/DoctorAwayDialog';
import { NoticeBar } from '@/components/staff/reception/NoticeBar';
import { NumberPanel } from '@/components/staff/reception/NumberPanel';
import { PrintedNumber } from '@/components/staff/reception/PrintedNumber';
import { ReadyReportList } from '@/components/staff/reception/ReadyReportList';
import { ReturnVisitPanel } from '@/components/staff/reception/ReturnVisitPanel';
import { useReceptionActions } from '@/components/staff/reception/useReceptionActions';
import { VisitList } from '@/components/staff/reception/VisitList';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The reception desk: today's arrivals on the left, a new number on the right. */
export function ReceptionScreen() {
  const [search, setSearch] = useState('');
  const path = `/api/reception/visits?search=${encodeURIComponent(search.trim())}`;
  const { data, error, refresh } = useLiveData(path, { keepOldData: true });
  const actions = useReceptionActions(refresh);
  const { notice, printed, isBusy } = actions;

  const [patient, setPatient] = useState(null); // someone we know, who gets a number on the right
  const [report, setReport] = useState(null); // someone who comes back with a report
  const [askingFor, setAskingFor] = useState(null); // a visit whose own doctor is away

  function checkIn(visit) {
    if (visit.isDoctorAway) setAskingFor(visit);
    else actions.checkIn(visit);
  }

  function giveNumber(visit) {
    setReport(null);
    setPatient(visit);
  }

  function finishReport(show, ...details) {
    setReport(null);
    show(...details);
  }

  function checkInWithOtherDoctor() {
    setAskingFor(null);
    actions.checkIn(askingFor, true);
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
              onGiveNumber={giveNumber}
              onCardSeen={actions.markCardSeen}
              onPutBack={actions.putBack}
            />
            <ReadyReportList search={search} chosenId={report?.ticketId} onChoose={setReport} />
            {notice && (
              <NoticeBar
                text={notice.text}
                isBusy={isBusy}
                onPrintAgain={notice.isPrinted && (() => window.print())}
                onUndo={notice.undo && actions.undo}
              />
            )}
          </section>
          {report ? (
            <ReturnVisitPanel
              key={report.ticketId}
              report={report}
              onCheckedIn={(...details) => finishReport(actions.showReturn, ...details)}
              onBooked={(person, startsAt) => finishReport(actions.showBooking, person, startsAt)}
              onCancel={() => setReport(null)}
            />
          ) : (
            <NumberPanel
              patient={patient}
              onDone={actions.showNumber}
              onForgetPatient={() => setPatient(null)}
            />
          )}
        </main>
        {askingFor && (
          <DoctorAwayDialog
            visit={askingFor}
            onOtherDoctor={checkInWithOtherDoctor}
            onClose={() => setAskingFor(null)}
          />
        )}
      </div>
      {printed && <PrintedNumber number={printed} />}
    </>
  );
}
