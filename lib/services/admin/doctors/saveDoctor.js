import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { countPatientsOfDoctor } from '@/lib/repositories/bookedVisits';
import {
  findDoctorPlan,
  replaceBreaks,
  replaceDays,
  saveDoctorDetails,
} from '@/lib/repositories/doctorPlans';
import { countOf } from '@/lib/services/admin/askFirst';
import { changeDoctor } from '@/lib/services/admin/doctors/changeDoctor';
import { lockDoctor } from '@/lib/services/admin/doctors/lockDoctor';
import { refuseTakenRooms } from '@/lib/services/admin/doctors/refuseTakenRooms';
import { expectVersion, versionOf } from '@/lib/services/admin/version';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * Saves a doctor's name, department, working days and daily breaks. Returns { question }, and the
 * new `version` once it is saved, so that the open form can be saved again.
 */
export function saveDoctor({ id, version, agreedTo, name, departmentId, days, breaks }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const before = await lockDoctor(db, id, time, departmentId);
    expectVersion(formOf(before), version);
    refuseIfLeft(before);
    await refuseTakenRooms(db, id, days);
    if (departmentId !== before.departmentId) await refuseIfNeeded(db, before);

    // In the order of the database, so that the same plan in another order is not a change.
    const after = {
      ...before,
      name,
      departmentId,
      days: days.toSorted((a, b) => a.weekday - b.weekday),
      breaks: breaks.toSorted((a, b) => (a.startsAt < b.startsAt ? -1 : 1)),
    };
    const save = async () => {
      await saveDoctorDetails(db, after);
      await replaceDays(db, id, after.days);
      await replaceBreaks(db, id, after.breaks);
    };
    const answer = await changeDoctor(db, { before, after, agreedTo, save }, time);
    if (answer.question) return answer;
    const saved = await findDoctorPlan(db, { today: dateInNepal(time), id });
    return { ...answer, version: versionOf(formOf(saved)) };
  });
}

/** The part of a doctor that this form changes. Adding leave meanwhile does not spoil the form. */
export function formOf({ name, departmentId, days, breaks }) {
  return { name, departmentId, days, breaks };
}

// Patients would be sent to a doctor who cannot sign in.
function refuseIfLeft({ name, isBlocked }) {
  if (!isBlocked) return;
  const message = `${name} has left. Give a new PIN first to let them back in.`;
  throw new ApiError(409, 'has_left', message);
}

/**
 * A booked visit belongs to the department of its doctor. If the doctor moved, a Medicine visit
 * would quietly become a Skin visit. So a doctor changes department only when nobody needs them.
 */
async function refuseIfNeeded(db, { id, name }) {
  const count = await countPatientsOfDoctor(db, id);
  if (count === 0) return;
  const patients = `${countOf(count, 'patient')} ${count === 1 ? 'is' : 'are'}`;
  const reason = `${patients} waiting, booked or expecting a report with ${name}.`;
  const message = `${reason} Change the department after that.`;
  throw new ApiError(409, 'doctor_needed', message, { departmentId: message });
}
