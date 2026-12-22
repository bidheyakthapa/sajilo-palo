import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readScreen } from '@/app/api/screen/waiting-room/[id]/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as pause } from '@/app/api/station/pause/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import { press, SHARMA, startFresh, startNext, THAPA } from '@/tests/integration/doctor';
import { idOf, putInLine, query } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('waiting_room');
beforeEach(startFresh);

const read = async (department) =>
  callRoute(readScreen, { params: { id: await idOf('departments', department) } });
const numbered = (patient, number, minutes, rest) =>
  putInLine({
    patient,
    at: 'Dr. Sharma',
    joinedAt: minutesBefore(NOW, minutes),
    ...rest,
    ticket: { number },
  });

test('it shows the rooms of one department, with numbers and no names', async () => {
  await numbered('Hari Shrestha', 9, 40);
  await numbered('Laxmi KC', 11, 30);
  await numbered('Suman Magar', 12, 20);
  await numbered('Sita Rai', 14, 10);
  await numbered('Gita Basnet', 10, 5, { at: 'Dr. Thapa' });
  await numbered('Rojina Maharjan', 5, 5, { at: 'Dr. Joshi', department: 'Dental' });
  await startNext(await staffCookie(SHARMA));
  await press(callNext, await staffCookie(THAPA));

  const { status, body } = await read('Medicine');
  assert.equal(status, 200);
  assert.deepEqual(
    body.rooms.map(({ name, code, isCalled, next }) => [name, code, isCalled, next]),
    [
      ['Room 1', null, false, []],
      ['Room 2', 'M9', false, ['M11', 'M12']],
      ['Room 3', 'M10', true, []],
    ],
  );
  const text = JSON.stringify(body);
  const people = await query('SELECT name FROM patients UNION SELECT name FROM staff');
  for (const { name } of people) assert.ok(!text.includes(name.split(' ').at(-1)), name);
  assert.ok(!text.includes('D5'));
});

test('payment, lab and pharmacy show their open desks', async () => {
  await numbered('Hari Shrestha', 21, 5, { at: 'Window 2' });
  const { rooms } = (await read('Payment')).body;
  assert.deepEqual(
    rooms.map(({ name, next }) => [name, next]),
    [
      ['Window 1', []],
      ['Window 2', ['M21']],
    ],
  );
  assert.deepEqual(
    (await read('Lab')).body.rooms.map(({ name }) => name),
    ['Lab 1'],
  );
  assert.deepEqual(
    (await read('Pharmacy')).body.rooms.map(({ name }) => name),
    ['Pharmacy 1'],
  );
});

test('a pause is shown without the name of the doctor', async () => {
  await press(pause, await staffCookie(SHARMA));
  const { rooms } = (await read('Medicine')).body;
  assert.equal(rooms[1].statusText, 'paused until 10:46');
});

test('the first look of a new day runs the morning clean-up', async () => {
  await numbered('Hari Shrestha', 31, 5);
  moveClockTo(24 * 60);
  const { body } = await read('Medicine');
  assert.ok(body.rooms.every(({ code, next }) => code === null && next.length === 0));
  const [{ value }] = await query(`SELECT value FROM settings WHERE key = 'last_opened_on'`);
  assert.equal(value, '2026-12-23');
});

test('an unknown department is not found', async () => {
  for (const id of [999, 'medicine', -1]) {
    const { status } = await callRoute(readScreen, { params: { id } });
    assert.ok([400, 404].includes(status));
  }
});
