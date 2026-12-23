import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { deleteLeave, replaceDays } from '@/lib/repositories/doctorPlans';
import { blockStaffMember } from '@/lib/repositories/staff';
import { changeDoctor } from '@/lib/services/admin/doctors/changeDoctor';
import { lockDoctor } from '@/lib/services/admin/doctors/lockDoctor';
import { now } from '@/lib/time/clock';

/**
 * A doctor leaves the hospital. They are signed out, cannot sign in again and have no working
 * days, which is how every other screen knows that they left. Their old visits stay as they are.
 */
export function letDoctorGo({ id, agreedTo }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const before = await lockDoctor(db, id, time);
    if (before.isBlocked && before.days.length === 0) {
      throw new ApiError(409, 'already_left', `${before.name} has already left.`);
    }

    const after = { ...before, days: [], leaves: [] };
    const save = async () => {
      await blockStaffMember(db, before.staffId);
      await replaceDays(db, id, []);
      for (const leave of before.leaves) await deleteLeave(db, id, leave.id);
    };
    const sentences = [`${before.name} is signed out at once and cannot sign in again.`];
    const change = { before, after, sentences, leavesHospital: true, agreedTo, save };
    return changeDoctor(db, change, time);
  });
}
