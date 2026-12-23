import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import {
  findExpectedAppointments,
  findPatientsAtLab,
  findPayingPatients,
} from '@/lib/repositories/expectedPatients';
import { describeArrival } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { predictMinutes } from '@/lib/services/queue/predictMinutes';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { readPastFacts } from '@/lib/services/queue/readPastFacts';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Everything that the waiting time needs about a department: how it is now, and what usually
 * happens. Both are described in lib/algorithms/types.js.
 * Give the `db` of withSnapshot, so that nobody is counted in two places.
 */
export async function readEstimateInput(db, departmentId, time) {
  const today = dateInNepal(time);
  const { stations, withoutStation } = await readDepartmentLine(db, departmentId, time);
  const lengths = await predictLengths(db, stations);
  const paying = await findPayingPatients(db, departmentId, today);
  const atLab = await findPatientsAtLab(db, departmentId, today);
  const appointments = await findExpectedAppointments(db, departmentId, today);

  return {
    department: {
      stations,
      waitingWithoutStation: withoutStation,
      paying: paying.map((patient) => describePaying(patient, lengths)),
      atLab: atLab.map((patient) => ({
        ...patient,
        leftDoctorAt: patient.leftDoctorAt.getTime(),
        predictedMinutes: lengths.find(patient.stationId, 'followUp'),
      })),
      appointments: appointments.map((appointment) => ({
        ...appointment,
        appointmentAt: appointment.appointmentAt.getTime(),
        predictedMinutes: lengths.find(appointment.stationId, visitTypeOf(appointment)),
      })),
      rules: await readQueueRules(db),
    },
    past: {
      ...(await readPastFacts(db, departmentId, time)),
      newVisitMinutes: lengths.average('new'),
      returnVisitMinutes: lengths.average('followUp'),
    },
  };
}

function describePaying(patient, lengths) {
  const { isTransfer, joinedAt, isPriority, stationId } = patient;
  const arrival = isTransfer
    ? { kind: 'transfer', arrivedAt: joinedAt.getTime(), appointmentAt: null, isPriority }
    : describeArrival(patient, isPriority);
  const ownDoctorId = isTransfer ? null : stationId;
  const predictedMinutes = lengths.find(ownDoctorId, visitTypeOf(arrival));
  return { arrival, stationId: ownDoctorId, predictedMinutes };
}

function visitTypeOf({ kind }) {
  return kind === 'follow_up' ? 'followUp' : 'new';
}

/** How long each doctor's visits should take. With no doctor yet, it is the average of all. */
async function predictLengths(db, stations) {
  const minutes = new Map();
  for (const { id } of stations) {
    minutes.set(id, {
      new: await predictMinutes(db, 'new', id),
      followUp: await predictMinutes(db, 'followUp', id),
    });
  }
  function average(visitType) {
    const all = [...minutes.values()].map((lengths) => lengths[visitType]);
    return all.reduce((sum, length) => sum + length, 0) / all.length;
  }
  return { average, find: (id, visitType) => minutes.get(id)?.[visitType] ?? average(visitType) };
}
