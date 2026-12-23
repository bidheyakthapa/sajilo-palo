import { isPastHours } from '@/lib/algorithms/leastWork';
import { withSnapshot } from '@/lib/db/transaction';
import { findReturnVisit } from '@/lib/repositories/appointments';
import { findMedicines, findTests } from '@/lib/repositories/catalog';
import { findVisit, findVisitsOfTicket } from '@/lib/repositories/consultations';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findPatientsOfStops, findWaitingForReport } from '@/lib/repositories/doctorPatients';
import { findSettings } from '@/lib/repositories/settings';
import { findStations } from '@/lib/repositories/stations';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { findDoctorsHere } from '@/lib/services/checkIn/doctorAway';
import { describePatient } from '@/lib/services/doctor/describePatient';
import { findOwnStation } from '@/lib/services/queue/atStation';
import { describeStatus } from '@/lib/services/queue/describeStatus';
import { listTurns } from '@/lib/services/queue/listTurns';
import { ageOf } from '@/lib/time/age';
import { dateInNepal, now } from '@/lib/time/clock';

const MINUTE = 60 * 1000;

/** Everything on the doctor's screen, except the earlier visits of a patient. */
export function readDoctorScreen(user) {
  return withSnapshot((db) => describeScreen(db, user, now().getTime()));
}

async function describeScreen(db, user, time) {
  const { id, departmentId } = await findOwnStation(db, user);
  const stations = await findStations(db, departmentId, dateInNepal(time));
  const station = stations.find((each) => each.id === id);
  const settings = await findSettings(db);
  const departmentLine = await readDepartmentLine(db, departmentId, time);
  const own = departmentLine.stations.find((each) => each.id === id);

  return {
    roomName: station.roomName,
    doctorName: station.name,
    status: station.status,
    isOnLeave: station.isOnLeave,
    statusText: describeStatus(station, time),
    hasOtherDoctor: (await findDoctorsHere(db, departmentId, time)).some((each) => each !== id),
    pauseMinutes: Number(settings.pause_minutes),
    today: dateInNepal(time),
    isPastHours: isPastHours(own, time),
    // Then nobody is called by itself any more, and the doctor may go home.
    isDayOver: isPastHours(own, time) && own.waiting.length === 0,
    current: await readCurrent(db, id, time, Number(settings.wait_for_called_minutes)),
    line: await readLine(db, departmentLine, id, time),
    waitingForReport: (await findWaitingForReport(db, id, dateInNepal(time))).map(
      describeWaitingForReport,
    ),
    tests: await findTests(db),
    medicines: await findMedicines(db),
  };
}

async function readCurrent(db, stationId, time, minutesToCome) {
  const stop = await findCurrentStop(db, stationId);
  if (!stop) return null;

  const [patient] = await findPatientsOfStops(db, [stop.id], dateInNepal(time));
  const visits = await findVisitsOfTicket(db, stop.ticketId);
  const tests = [
    ...visits.flatMap((visit) => visit.tests),
    ...(await findEarlierTests(db, patient.reportConsultationId)),
  ];
  const hasStarted = stop.status === 'serving';
  const minutes = Math.floor((time - (hasStarted ? stop.startedAt : stop.calledAt)) / MINUTE);
  return {
    ...describePatient(patient),
    hasStarted,
    minutes: Math.max(0, minutes),
    isSlowToCome: !hasStarted && minutes >= minutesToCome,
    reports: tests.filter(({ status }) => status === 'reported'),
    testCount: tests.length,
    keptMedicines: findKeptMedicines(visits),
    returnAt: (await findReturnVisit(db, stop))?.startsAt ?? null,
  };
}

/** The tests of the visit whose report they came back for on another day, each with that day. */
async function findEarlierTests(db, consultationId) {
  if (consultationId === null) return [];
  const { tests, finishedAt } = await findVisit(db, consultationId);
  return tests.map((test) => ({ ...test, visitDate: dateInNepal(finishedAt) }));
}

/** Medicine from earlier in this visit that waited for the report, so nobody has it yet. */
function findKeptMedicines([lastVisit]) {
  const medicines = lastVisit?.medicines ?? [];
  return medicines
    .filter(({ isGiven }) => !isGiven)
    .map(({ medicineId, morning, day, night, days }) => ({
      medicineId,
      morning,
      day,
      night,
      days,
    }));
}

async function readLine(db, departmentLine, stationId, time) {
  const stopIds = listTurns(departmentLine, stationId, time).map((turn) => turn.id);
  const patients = await findPatientsOfStops(db, stopIds, dateInNepal(time));
  return stopIds
    .map((stopId) => patients.find((patient) => patient.stopId === stopId))
    .map(describePatient);
}

function describeWaitingForReport({ birthYear, ...patient }) {
  return { ...patient, age: ageOf(birthYear) };
}
