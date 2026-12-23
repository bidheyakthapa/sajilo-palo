import { hashPin } from '@/lib/auth/pin';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { insertDoctorStation, replaceBreaks, replaceDays } from '@/lib/repositories/doctorPlans';
import { expectClinic } from '@/lib/services/admin/doctors/lockDoctor';
import { refuseTakenRooms } from '@/lib/services/admin/doctors/refuseTakenRooms';
import { insertNewStaff } from '@/lib/services/admin/staff/insertNewStaff';

/** Adds a doctor who can sign in at once. Returns the id of their station. */
export async function addDoctor({ staffNo, pin, name, departmentId, days, breaks }) {
  const pinHash = await hashPin(pin); // slow on purpose, so it comes before the locks
  return withTransaction(async (db) => {
    await expectClinic(db, departmentId);
    await lockDepartments(db, [departmentId]);
    await refuseTakenRooms(db, null, days);

    const person = { staffNo, name, role: 'doctor', pinHash, departmentId };
    const staffId = await insertNewStaff(db, person);
    const id = await insertDoctorStation(db, { name, departmentId, staffId });
    await replaceDays(db, id, days);
    await replaceBreaks(db, id, breaks);
    return { id };
  });
}
