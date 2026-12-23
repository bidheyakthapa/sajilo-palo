import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { deleteLeave, insertLeave } from '@/lib/repositories/doctorPlans';
import { changeDoctor } from '@/lib/services/admin/doctors/changeDoctor';
import { lockDoctor } from '@/lib/services/admin/doctors/lockDoctor';
import { isDoctorHere } from '@/lib/services/checkIn/doctorAway';
import { expectChange } from '@/lib/services/queue/expectChange';
import { bringBack } from '@/lib/services/tickets/bringBack';
import { dateInNepal, formatDate, now } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

const MOST_DAYS_AHEAD = 365;

/** Adds days off. Leave that covers today starts at once. */
export function addLeave({ id, fromDate, toDate, agreedTo }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const before = await lockDoctor(db, id, time);
    refuseWrongDates({ fromDate, toDate }, dateInNepal(time));
    refuseSecondLeave(before, { fromDate, toDate });

    const after = { ...before, leaves: [...before.leaves, { fromDate, toDate }] };
    const save = () => insertLeave(db, id, { fromDate, toDate });
    return changeDoctor(db, { before, after, agreedTo, save }, time);
  });
}

/**
 * Takes leave away again. Whoever already chose another day keeps it. The others are in the line
 * again, if the doctor is at work now. One who left for today presses "I am back" first.
 */
export function removeLeave({ id, leaveId }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const { departmentId } = await lockDoctor(db, id, time);
    expectChange(await deleteLeave(db, id, leaveId));
    const isBack = await isDoctorHere(db, { doctorId: id, departmentId }, time);
    if (isBack) await bringBack(db, { id, departmentId }, time);
  });
}

function refuseWrongDates({ fromDate, toDate }, today) {
  if (fromDate < today) {
    const message = 'Leave cannot begin before today.';
    throw new ApiError(400, 'leave_in_past', message, { fromDate: message });
  }
  if (toDate > addDays(today, MOST_DAYS_AHEAD)) {
    const message = 'Choose a day within one year.';
    throw new ApiError(400, 'leave_too_far', message, { toDate: message });
  }
}

function refuseSecondLeave({ name, leaves }, { fromDate, toDate }) {
  const other = leaves.find((leave) => leave.fromDate <= toDate && fromDate <= leave.toDate);
  if (!other) return;
  const days = `${formatDate(other.fromDate)} to ${formatDate(other.toDate)}`;
  const message = `${name} is already on leave from ${days}.`;
  throw new ApiError(409, 'already_on_leave', message, { fromDate: message });
}
