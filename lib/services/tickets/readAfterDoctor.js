import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDuePayments } from '@/lib/repositories/payments';
import { findMedicinesToGive } from '@/lib/repositories/prescriptions';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { hasChosenOtherDay } from '@/lib/repositories/returnVisits';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findReports } from '@/lib/repositories/visitRecords';
import { describeSteps } from '@/lib/services/tickets/describeSteps';
import { describeTest } from '@/lib/services/visits/describeTest';
import { readNextVisit } from '@/lib/services/visits/readNextVisit';
import { now, todayInNepal } from '@/lib/time/clock';

/**
 * What a patient does between the doctor and going home, or null when that is not where they are.
 * `steps` is what describeSteps returns, or null at home, and `report` is what they wait for.
 */
export async function readAfterDoctor(db, ticket, place) {
  if (!['active', 'waiting_report'].includes(ticket.status)) return null;
  const mustPayFor = (await findDuePayments(db, [ticket.id])).map(({ reason }) => reason);
  if (place?.kind === 'clinic' || mustPayFor.includes('ticket')) return null;

  const progress = await findReportProgress(db, ticket.id);
  const report = progress && (await describeReport(db, ticket, progress));
  const medicines = await findMedicinesToGive(db, [ticket.id]);
  const hasPaidMedicine = medicines.some(({ isPaid }) => isPaid);
  if (place === null && report === null) return null;
  const isInHospital = ticket.status === 'active';
  const locations = {
    lab: await findLocation(db, 'lab'),
    pharmacy: await findLocation(db, 'pharmacy'),
  };
  return {
    report,
    steps: isInHospital ? describeSteps({ place, report, mustPayFor, hasPaidMedicine, locations }) : null,
  };
}

async function describeReport(db, ticket, progress) {
  const today = todayInNepal();
  const { consultationId, readyOn, missingCount, mostUsualDays, doctorName } = progress;
  const { roomName, location } = await findPlaceOfStop(db, progress.stopId, today);
  const nextVisit = await readNextVisit(db, [consultationId], now());
  const hasChosenDay = await hasChosenOtherDay(db, consultationId);
  return {
    consultationId,
    doctorName,
    roomName,
    location,
    readyOn,
    isDayOfVisit: ticket.visitDate === today,
    isReady: missingCount === 0,
    isLate: readyOn !== null && readyOn < today,
    takesDays: readyOn === null ? mostUsualDays > 0 : readyOn > today,
    tests: (await findReports(db, [consultationId])).map(describeTest),
    nextVisit,
    comesBackAt: hasChosenDay ? (nextVisit?.startsAt ?? null) : null,
  };
}

/** How to get to the lab or the pharmacy. The hospital has one of each. */
async function findLocation(db, kind) {
  const [{ location }] = await findDepartmentsByKind(db, kind);
  return location;
}
