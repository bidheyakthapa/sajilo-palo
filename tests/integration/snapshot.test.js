import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readScreen } from '@/app/api/screen/waiting-room/[id]/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as doctorScreen } from '@/app/api/station/doctor/route';
import { POST as moreTime } from '@/app/api/ticket/[id]/more-time/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { withSnapshot } from '@/lib/db/transaction';
import { callRoute } from '@/tests/integration/callRoute';
import { press, SHARMA, startFresh, THAPA } from '@/tests/integration/doctor';
import { idOf, putInLine, query } from '@/tests/integration/hospital';
import { patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('snapshot');
beforeEach(startFresh);

test('reads in one snapshot do not see what others save meanwhile, and can change nothing', async () => {
  const { stopId } = await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma' });
  const read = `SELECT status FROM stops WHERE id = ${stopId}`;
  await withSnapshot(async (db) => {
    const first = (await db.query(read)).rows;
    await query(`UPDATE stops SET status = 'called' WHERE id = $1`, [stopId]);
    assert.deepEqual((await db.query(read)).rows, first);
  });
  await assert.rejects(
    withSnapshot((db) => db.query('DELETE FROM stops')),
    /read-only transaction/,
  );
});

test('phone, wall and doctor always get an answer while the patient is called and goes back', async () => {
  const { ticketId } = await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma' });
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Thapa' });
  const phone = await patientCookie('9800000001');
  const doctors = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  const params = { id: ticketId };
  const medicine = { id: await idOf('departments', 'Medicine') };
  let isOver = false;

  async function keepReading(route, options) {
    const statuses = new Set();
    while (!isOver) statuses.add((await callRoute(route, options)).status);
    return [...statuses];
  }
  const readers = [
    keepReading(readTicket, { cookie: phone, params }),
    keepReading(readTicket, { cookie: phone, params }),
    keepReading(readScreen, { params: medicine }),
    keepReading(doctorScreen, { cookie: doctors[0] }),
  ];
  for (let round = 0; round < 40; round += 1) {
    await press(callNext, doctors[round % 2]);
    await callRoute(moreTime, { cookie: phone, params, body: {} });
  }
  isOver = true;
  assert.deepEqual(await Promise.all(readers), [[200], [200], [200], [200]]);
});
