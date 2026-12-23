import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as save } from '@/app/api/consult/save/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as start } from '@/app/api/station/start/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  press,
  readCodes,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
} from '@/tests/integration/doctor';
import { putInLine, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('doctor_calls');
beforeEach(startFresh);

const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });
const waiting = (patient, minutes, rest) =>
  putInLine({ patient, at: 'Dr. Sharma', ...ago(minutes), ...rest });

test('the screen shows the patient, why they came, how long, and the line', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 40, { ticket: { number: 9 } });
  await waiting('Suman Magar', 30, { ticket: { number: 12, kind: 'follow_up' } });
  await waiting('Mohan Rai', 20, { ticket: { number: 14 } });
  await press(callNext, cookie);
  moveClockTo(2.1);
  const called = await readDoctor(cookie);
  assert.deepEqual([called.roomName, called.doctorName], ['Room 2', 'Dr. Sharma']);
  const { code, name, age, visitType, hasStarted, minutes, isSlowToCome } = called.current;
  assert.deepEqual(
    [code, name, age, visitType, hasStarted, minutes, isSlowToCome],
    ['M9', 'Hari Shrestha', 45, 'New patient', false, 2, true],
  );
  assert.deepEqual(
    called.line.map((person) => [person.code, person.visitType]),
    [
      ['M12', 'Follow-up'],
      ['M14', 'Senior citizen'],
    ],
  );

  await press(start, cookie, { stopId: called.current.stopId });
  moveClockTo(8.2);
  const { current } = await readDoctor(cookie);
  assert.deepEqual([current.hasStarted, current.minutes, current.isSlowToCome], [true, 6, false]);
});

test('two doctors who call at the same moment never get the same patient', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  for (let round = 0; round < 10; round += 1) {
    await sendEveryoneHome();
    const people = [await waiting('Sita Rai', 10)];
    if (round % 2 === 1) people.push(await waiting('Hari Shrestha', 5));
    const answers = await Promise.all([press(callNext, sharma), press(callNext, thapa)]);

    const hasCalled = answers.map(({ body }) => body.hasCalled);
    assert.equal(hasCalled.filter(Boolean).length, people.length);
    const stops = [];
    for (const { ticketId } of people) stops.push(await readLastStop(ticketId));
    assert.ok(stops.every(({ status }) => status === 'called'));
    assert.equal(new Set(stops.map(({ station }) => station)).size, people.length);
  }
});

test('two doctors who save at the same moment call two different patients', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  await waiting('Hari Shrestha', 40);
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa', ...ago(39) });
  const stops = [await startNext(sharma), await startNext(thapa)];
  const next = [await waiting('Sita Rai', 10), await waiting('Laxmi KC', 9)];
  const answers = await Promise.all([saveVisit(sharma, stops[0]), saveVisit(thapa, stops[1])]);
  assert.deepEqual(
    answers.map(({ status }) => status),
    [200, 200],
  );
  const stations = [];
  for (const { ticketId } of next) stations.push((await readLastStop(ticketId)).station);
  assert.deepEqual(stations.sort(), ['Dr. Sharma', 'Dr. Thapa']);
});

test('a patient who does not come is highlighted, moved back, and the next one is called', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 40, { ticket: { number: 91 } });
  await waiting('Gita Basnet', 30, { ticket: { number: 92 } });
  await waiting('Laxmi KC', 20, { ticket: { number: 93 } });
  await waiting('Sita Rai', 10, { ticket: { number: 94 } });
  await press(callNext, cookie);
  const { stopId } = (await readDoctor(cookie)).current;
  await press(didNotCome, cookie, { stopId });
  assert.equal((await readDoctor(cookie)).current.code, 'M92');
  assert.deepEqual(await readCodes(cookie), ['M93', 'M91', 'M94']);
});
