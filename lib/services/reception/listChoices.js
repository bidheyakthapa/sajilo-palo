import { getPool } from '@/lib/db/pool';
import { describeChoice } from '@/lib/services/tickets/describeWaiting';
import { findAllChoices } from '@/lib/services/tickets/findChoices';
import { now } from '@/lib/time/clock';

/** The patients whose doctor has gone home, for reception to help those without a phone. */
export async function listChoices() {
  const db = getPool();
  const time = now().getTime();
  const choices = await findAllChoices(db, time);
  return Promise.all(
    choices.map(async (choice) => ({
      ticketId: choice.ticketId,
      code: choice.code,
      patientName: choice.patientName,
      ...(await describeChoice(db, choice, time)),
    })),
  );
}
