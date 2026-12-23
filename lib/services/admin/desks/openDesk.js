import { ApiError } from '@/lib/api/ApiError';
import { DESK_ROLES } from '@/lib/auth/places';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findDesks, findStaffWithoutDesk, openDesk } from '@/lib/repositories/desks';
import { findStation } from '@/lib/repositories/stations';

/** Every payment window, lab desk and pharmacy counter, and who could still sit at one. */
export async function listAllDesks() {
  const places = await Promise.all(
    DESK_ROLES.map(async (kind) => {
      const desks = await findDesks(getPool(), kind);
      const freeStaff = await findStaffWithoutDesk(getPool(), kind);
      return desks.map(({ id, name, staffName }) => ({ id, name, staffName, freeStaff }));
    }),
  );
  return { desks: places.flat() };
}

/**
 * Opens a desk for an admin. Patients are sent to an open desk at once, so the admin says who
 * will be there. A desk with nobody at it would leave them waiting for no one.
 */
export async function openDeskFor({ id, staffId }) {
  return withTransaction(async (db) => {
    const desk = await findStation(db, id);
    if (!desk || desk.kind === 'clinic') {
      throw new ApiError(404, 'no_such_desk', 'We could not find this desk.');
    }
    await lockDepartments(db, [desk.departmentId]);

    const locked = (await findDesks(db, desk.kind)).find((each) => each.id === id);
    if (locked.staffId !== null) {
      throw new ApiError(409, 'desk_taken', `${locked.staffName} is already at ${locked.name}.`);
    }
    const freeStaff = await findStaffWithoutDesk(db, desk.kind);
    const person = freeStaff.find((each) => each.id === staffId);
    if (!person) {
      const message = `Choose someone who can work at ${locked.name} and has no desk yet.`;
      throw new ApiError(409, 'not_free', message, { staffId: message });
    }
    await openDesk(db, id, staffId);
    return { deskName: locked.name, staffName: person.name };
  });
}
