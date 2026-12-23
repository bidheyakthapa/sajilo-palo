import { isStillHere } from '@/lib/algorithms/leastWork';
import { isOnLeave } from '@/lib/algorithms/bookedVisits';
import { findBookedVisits } from '@/lib/repositories/bookedVisits';
import { findBookingDuty, saveBookingDoctor } from '@/lib/repositories/bookingDuty';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { askFirst } from '@/lib/services/admin/askFirst';
import {
  describeDuty,
  describeLine,
  describeNewHours,
  describeVisits,
  findDutyToHandOver,
} from '@/lib/services/admin/doctors/describeChange';
import { sendLineAway } from '@/lib/services/admin/sendLineAway';
import { isDoctorHere } from '@/lib/services/checkIn/doctorAway';
import { bringBackIfHere } from '@/lib/services/tickets/bringBack';
import { dateInNepal } from '@/lib/time/clock';
import { weekdayOf } from '@/lib/time/dates';

/**
 * Every change to a doctor that can take something away from a patient goes through here, so none
 * can forget the people it touches.
 * `before` comes from lockDoctor and `after` is the same doctor with the new plan. If someone is
 * touched, it saves nothing and returns { question } until the admin agrees. Otherwise it runs
 * `save`, looks after the line and the booking duty, and returns { question: null }. A doctor who
 * is here again because of the change gets back everyone who has not chosen another day.
 * `sentences` are more things that the admin must agree to. `leavesHospital` empties the line also
 * when the doctor does not work today, because they can come in on a day off and call someone.
 */
export async function changeDoctor(db, change, time) {
  const { before, after, sentences = [], leavesHospital = false, agreedTo, save } = change;
  const today = dateInNepal(time);
  const { id, departmentId } = before;
  const plansBefore = await findDoctorPlans(db, { today, departmentId });
  const others = plansBefore.filter((doctor) => doctor.id !== id);
  const plansAfter = after.departmentId === departmentId ? [...others, after] : others;

  const isHereAfter = after.departmentId === departmentId && worksOn(after, today);
  const goesHome = leavesHospital || (worksOn(before, today) && !isHereAfter);
  const handedOver = findDutyToHandOver(await findBookingDuty(db), id, plansAfter);
  const asked = askFirst(
    [
      ...sentences,
      ...describeVisits(await findBookedVisits(db, departmentId, time), plansBefore, plansAfter),
      ...(await describeToday(db, { before, after, goesHome }, time)),
      ...describeDuty(handedOver),
    ],
    agreedTo,
  );
  if (asked) return asked;

  const wasHere = await isDoctorHere(db, { doctorId: id, departmentId }, time);
  await save();
  for (const duty of handedOver) await saveBookingDoctor(db, duty);
  if (goesHome) await sendLineAway(db, { id, departmentId }, time);
  else if (!wasHere) await bringBackIfHere(db, { id, departmentId: after.departmentId }, time);
  return { question: null };
}

function worksOn({ days, leaves }, date) {
  return days.some(({ weekday }) => weekday === weekdayOf(date)) && !isOnLeave(leaves, date);
}

async function describeToday(db, { before, after, goesHome }, time) {
  const line = await readLine(db, before, time);
  if (goesHome) return describeLine(line);
  const weekday = weekdayOf(dateInNepal(time));
  const [hoursBefore, hoursAfter] = [before, after].map(({ days, breaks }) =>
    JSON.stringify([days.find((day) => day.weekday === weekday), breaks]),
  );
  return hoursBefore === hoursAfter ? [] : describeNewHours(line);
}

async function readLine(db, { id, name, departmentId }, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  const own = stations.find((station) => station.id === id);
  return {
    name,
    waitingCount: own.waiting.length,
    isWithPatient: own.currentPatient !== null,
    hasOtherDoctor: stations.some((station) => station !== own && isStillHere(station, time)),
  };
}
