import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidDate, reportRanges } from '../src/dates.js';
import { parseReadingInput } from '../src/validation.js';

const TODAY = '2026-10-15';
const ok = { value: 120, slot: 'morning', date: '2026-10-15' };
const messageFor = (changes) => {
  try { parseReadingInput({ ...ok, ...changes }, TODAY); } catch (e) { return e.message; }
  return null;
};

test('report ranges match the assignment example (15 Oct 2026)', () => {
  assert.deepEqual(reportRanges('2026-10-15'), {
    daily: { from: '2026-10-15', to: '2026-10-15' },
    monthToDate: { from: '2026-10-01', to: '2026-10-15' },
    monthly: { from: '2026-09-01', to: '2026-09-30' },
  });
});

test('previous month works across a year change and in a leap year', () => {
  assert.deepEqual(reportRanges('2026-01-10').monthly, { from: '2025-12-01', to: '2025-12-31' });
  assert.deepEqual(reportRanges('2024-03-05').monthly, { from: '2024-02-01', to: '2024-02-29' });
  assert.deepEqual(reportRanges('2026-03-31').monthly, { from: '2026-02-01', to: '2026-02-28' });
});

test('isValidDate rejects impossible dates', () => {
  assert.equal(isValidDate('2026-02-28'), true);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('15-10-2026'), false);
  assert.equal(isValidDate(undefined), false);
});

test('a valid reading passes', () => {
  assert.deepEqual(parseReadingInput({ ...ok, value: '120' }, TODAY), ok);
  assert.equal(messageFor({ value: 40 }), null);
  assert.equal(messageFor({ value: 600 }), null);
});

test('value is required', () => {
  for (const value of [undefined, null, '', '   ']) assert.equal(messageFor({ value }), 'Please enter a glucose value.');
});

test('value must be a whole number from 40 to 600', () => {
  for (const value of [39, 601, 0, -50, 120.5, '12.5', 'abc', '1e2']) {
    assert.equal(messageFor({ value }), 'Value must be between 40 and 600 mg/dl.', `value ${value}`);
  }
});

test('date cannot be in the future, today is fine', () => {
  assert.equal(messageFor({ date: '2026-10-16' }), 'Date cannot be in the future.');
  assert.equal(messageFor({ date: '2026-10-15' }), null);
});

test('slot and date must be valid', () => {
  assert.equal(messageFor({ slot: 'midnight' }), 'Please choose a time slot.');
  assert.equal(messageFor({ date: 'tomorrow' }), 'Please enter a valid date.');
});
