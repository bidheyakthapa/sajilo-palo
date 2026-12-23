import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePrinted } from '@/components/staff/reception/describePrinted';

const NUMBER = { ticketId: 7, code: 'M2', patientName: 'Kamala Rai', goTo: 'Window 1' };

test('a new number can be taken back', () => {
  assert.deepEqual(describePrinted(NUMBER, 'The time is now 11:00. '), {
    text: 'The time is now 11:00. M2 printed. Send Kamala to Window 1.',
    undo: { path: '/api/reception/tickets/7/undo' },
    isPrinted: true,
  });
});

test('a number that existed already cannot, because it may be of another person', () => {
  const { text, undo } = describePrinted({ ...NUMBER, existedBefore: true });
  assert.deepEqual([text, undo], ['M2 printed. Send Kamala to Window 1.', null]);
});
