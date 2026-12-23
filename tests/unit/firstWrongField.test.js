import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findFirstWrongField } from '@/lib/api/firstWrongField';

/** A form as the browser would show it. `described` is what each message belongs to, by its id. */
function makeForm({ message = null, described = {} }) {
  return {
    querySelector(selector) {
      if (selector === '[data-field-error]') return message;
      const [, id] = selector.match(/^\[aria-describedby="(.+)"\]$/);
      return described[id] ?? null;
    },
  };
}

test('it is the input that the first message describes', () => {
  const form = makeForm({
    message: { id: 'name-error', parentElement: 'the box around it' },
    described: { 'name-error': 'the name input' },
  });
  assert.equal(findFirstWrongField(form), 'the name input');
});

test('a message about a whole group, such as the working days, gives the group', () => {
  assert.equal(
    findFirstWrongField(makeForm({ message: { id: '', parentElement: 'days' } })),
    'days',
  );
  const unlinked = makeForm({ message: { id: 'x', parentElement: 'breaks' } });
  assert.equal(findFirstWrongField(unlinked), 'breaks');
});

test('without a message, or without a form, there is no field and nothing breaks', () => {
  assert.equal(findFirstWrongField(makeForm({})), null);
  assert.equal(findFirstWrongField(null), null);
  assert.equal(findFirstWrongField(undefined), null);
});
