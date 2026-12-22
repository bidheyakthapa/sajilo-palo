import { dateInNepal } from '../../lib/time/clock.js';
import { seedAppointments } from './appointments.js';
import { seedDesks } from './desks.js';
import { seedDoctors } from './doctors.js';
import { seedHospital } from './hospital.js';
import { seedPatients } from './patients.js';

/** Fills empty tables with Sajilo Hospital. Everything in it is made up. */
export async function seedDatabase(db, now) {
  const today = dateInNepal(now);
  await seedHospital(db);
  await seedDoctors(db, today);
  await seedDesks(db);
  await seedPatients(db, today);
  await seedAppointments(db, today);
}
