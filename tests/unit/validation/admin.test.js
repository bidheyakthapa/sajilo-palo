import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookingDutySchema } from '@/lib/validation/admin/bookingDuty';
import { addDoctorSchema, addLeaveSchema } from '@/lib/validation/admin/doctor';
import { HOSPITAL_RULES, setupSchema } from '@/lib/validation/admin/setup';
import { checkInput } from '@/lib/validation/checkInput';
import { STARTING_RULES } from '@/lib/algorithms/rules';

function messagesFor(schema, values) {
  try {
    checkInput(schema, values);
  } catch (error) {
    return error.fields;
  }
  return null;
}

const DAY = { weekday: 1, roomId: 2, startsAt: '10:00', endsAt: '14:00' };
const DOCTOR = {
  name: 'Dr. Rai',
  staffNo: '1010',
  pin: '123456',
  departmentId: 1,
  days: [DAY],
  breaks: [{ label: 'Tea', startsAt: '11:30', minutes: 15 }],
};
const messagesForDoctor = (changes) => messagesFor(addDoctorSchema, { ...DOCTOR, ...changes });

test('a good doctor is accepted', () => assert.equal(messagesForDoctor({}), null));

test('working days need a room, real hours and each day once', () => {
  assert.deepEqual(messagesForDoctor({ days: [] }), { days: 'Choose at least one working day.' });
  assert.deepEqual(messagesForDoctor({ days: [DAY, DAY], breaks: [] }), {
    days: 'Choose each day only once.',
  });
  const wrongDays = [
    [{ roomId: null }, 'roomId', 'Choose a room.'],
    [{ endsAt: '10:00' }, 'endsAt', 'The day must end after it starts.'],
    [{ startsAt: '25:00' }, 'startsAt', 'Choose when the day starts.'],
    [{ endsAt: '23:00' }, 'endsAt', 'Choose a time from 7:00 in the morning to 6:30 in the evening.'],
  ];
  for (const [change, field, message] of wrongDays) {
    const answer = messagesForDoctor({ days: [{ ...DAY, ...change }], breaks: [] });
    assert.equal(answer[`days.0.${field}`], message);
  }
});

test('breaks must lie inside a working day and never touch each other', () => {
  const breaks = (...list) =>
    messagesForDoctor({
      breaks: list.map(([startsAt, minutes]) => ({ label: 'Tea', startsAt, minutes })),
    });
  assert.equal(breaks(['11:30', 15], ['11:45', 15]), null);
  assert.deepEqual(breaks(['11:30', 30], ['11:45', 15]), {
    'breaks.1.startsAt': 'Two breaks are at the same time.',
  });
  assert.deepEqual(breaks(['13:45', 30]), {
    'breaks.0.startsAt': 'No working day includes this break.',
  });
});

test('the name of a break loses invisible characters, and must not look empty', () => {
  const withLabel = (label) => ({ ...DOCTOR, breaks: [{ label, startsAt: '11:30', minutes: 15 }] });
  const labelOf = (label) => checkInput(addDoctorSchema, withLabel(label)).breaks[0].label;
  assert.equal(labelOf('Te\u0000a'), 'Tea');
  assert.equal(labelOf('  Tea \n 2 '), 'Tea 2');
  assert.equal(labelOf('चिया'), 'चिया');
  for (const label of ['', '   ', '\u200B', '\u200D', '\u0000', '--', null]) {
    assert.deepEqual(messagesFor(addDoctorSchema, withLabel(label)), {
      'breaks.0.label': 'Name the break, such as Tea.',
    });
  }
});

test('leave ends on or after its first day, and the days must exist', () => {
  const leave = (fromDate, toDate) => messagesFor(addLeaveSchema, { id: '1', fromDate, toDate });
  assert.equal(leave('2026-12-29', '2026-12-29'), null);
  assert.deepEqual(leave('2026-12-29', '2026-12-28'), {
    toDate: 'The last day must not be before the first.',
  });
  assert.deepEqual(leave('2026-02-30', '2026-12-28'), {
    fromDate: 'Choose the first day of the leave.',
  });
});

test('the starting values of the queue rules are in the lists', () => {
  const choicesOf = (key) => HOSPITAL_RULES.find((rule) => rule.key === key).choices;
  assert.ok(choicesOf('head_start_minutes').includes(STARTING_RULES.headStartMinutes));
  assert.ok(choicesOf('late_after_minutes').includes(STARTING_RULES.lateAfterMinutes));
  assert.ok(choicesOf('places_back_after_miss').includes(STARTING_RULES.placesBackAfterMiss));
});

test('an empty choice is refused and never becomes 0', () => {
  const rules = Object.fromEntries(HOSPITAL_RULES.map(({ key, choices }) => [key, choices[0]]));
  const setup = { version: 'x', departments: [], tests: [], rules };
  assert.equal(messagesFor(setupSchema, setup), null);
  for (const empty of ['', null, false, [], undefined]) {
    const wrong = { ...setup, rules: { ...rules, head_start_minutes: empty } };
    assert.deepEqual(messagesFor(setupSchema, wrong), {
      'rules.head_start_minutes': 'Choose one from the list.',
    });
  }
});

test('an empty place in a list gets one of our own messages', () => {
  const rules = Object.fromEntries(HOSPITAL_RULES.map(({ key, choices }) => [key, choices[0]]));
  const setup = { version: 'x', departments: [], tests: [], rules };
  const duty = { departmentId: 1, version: 'x', days: [] };
  const forms = [
    [addDoctorSchema, DOCTOR, ['days', 'breaks']],
    [setupSchema, setup, ['departments', 'tests']],
    [bookingDutySchema, duty, ['days']],
  ];
  for (const [schema, values, lists] of forms) {
    for (const list of lists) {
      for (const wrong of [null, 5, 'x', []]) {
        const messages = Object.values(messagesFor(schema, { ...values, [list]: [wrong] }));
        assert.ok(messages.length > 0);
        for (const message of messages) assert.doesNotMatch(message, /invalid|expected/i);
      }
    }
  }
  assert.deepEqual(messagesFor(bookingDutySchema, { ...duty, days: [{ weekday: 7, stationId: 1 }] }), {
    'days.0.weekday': 'Choose a day of the week.',
  });
});
