import { dateInNepal } from '@/lib/time/clock';
import { seedAppointments } from '@/db/seed/appointments';
import { seedDesks } from '@/db/seed/desks';
import { seedDoctors } from '@/db/seed/doctors';
import { seedHospital } from '@/db/seed/hospital';
import { seedPatients } from '@/db/seed/patients';

/** Fills empty tables with Sajilo Hospital. Everything in it is made up. */
export async function seedDatabase(db, now) {
  const today = dateInNepal(now);
  await seedHospital(db, today);
  await seedDoctors(db, today);
  await seedDesks(db);
  await seedPatients(db, now);
  await seedAppointments(db, today);
}
