import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeAdvice } from '@/lib/services/visits/describeAdvice';

const titleAndText = (summary) => {
  const { title, text } = describeAdvice([summary]);
  return [title, text];
};

test('the first short sentence becomes the title', () => {
  assert.deepEqual(titleAndText('Viral fever. Rest at home.'), ['Viral fever', 'Rest at home.']);
  assert.deepEqual(titleAndText('Viral fever'), ['Viral fever', '']);
  assert.deepEqual(titleAndText('Viral fever\nRest.'), ['Viral fever', 'Rest.']);
  assert.deepEqual(titleAndText('ज्वरो। आराम गर्नुहोस्।'), ['ज्वरो', 'आराम गर्नुहोस्।']);
});

test('numbers and doctors do not end a sentence', () => {
  assert.deepEqual(titleAndText('Take 2.5 ml. Rest.'), ['Take 2.5 ml', 'Rest.']);
  assert.deepEqual(titleAndText('See Dr. Rai. Rest.'), ['See Dr. Rai', 'Rest.']);
});

test('a long sentence stays whole under a plain title', () => {
  const long = 'Rest at home and drink plenty of water until the fever is gone.';
  assert.deepEqual(titleAndText(long), ['Your visit', long]);
});

test('an empty summary has its own words, and earlier advice stays', () => {
  assert.deepEqual(describeAdvice(['  ', 'We need a test.', '']), {
    title: 'Your visit',
    text: 'Your doctor has explained this in person.',
    earlier: ['We need a test.'],
  });
});
