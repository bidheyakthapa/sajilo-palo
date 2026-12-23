import { z } from 'zod';

const BIGGEST_ID = 2_147_483_647; // the biggest integer that our id columns can hold

/** The id of a row. A number that no row can have is refused before it reaches the database. */
export function idSchema(message) {
  return z.int(message).positive(message).max(BIGGEST_ID, message);
}

/** The same for an id in the address, such as the 14 in /api/ticket/14. It arrives as text. */
export function addressIdSchema(message) {
  return z.coerce.number(message).pipe(idSchema(message));
}

/** The department in an address, such as /screen/waiting-room/1. */
export const departmentSchema = z.object({
  id: addressIdSchema('We could not find this department.'),
});
