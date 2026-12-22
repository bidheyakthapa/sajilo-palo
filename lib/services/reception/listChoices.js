import { getPool } from '@/lib/db/pool';
import { findAllChoices } from '@/lib/repositories/choices';
import { describeChoice } from '@/lib/services/tickets/describeWaiting';
import { now } from '@/lib/time/clock';

/** The patients whose own doctor has gone home, for reception to help those without a phone. */
export async function listChoices() {
  const db = getPool();
  const time = now().getTime();
  const choices = await findAllChoices(db);
  return Promise.all(
    choices.map(async ({ ticketId, code, patientName, ...choice }) => ({
      ticketId,
      code,
      patientName,
      ...(await describeChoice(db, choice, time)),
    })),
  );
}
