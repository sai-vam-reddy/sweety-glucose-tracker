import { HttpError } from './errors.js';
import { isValidDate } from './dates.js';

export const SLOTS = {
  morning: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
export const SLOT_KEYS = Object.keys(SLOTS);
export const MIN_VALUE = 40;
export const MAX_VALUE = 600;
export const MAX_PER_DAY = 4;

const RANGE_MESSAGE = `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`;

// Checks one reading's own fields (not the other readings of that day).
// Returns cleaned { value, slot, date } or throws HttpError with a message for the UI.
export function parseReadingInput(body, today) {
  const { value: raw, slot, date } = body ?? {};

  if (raw === undefined || raw === null || String(raw).trim() === '') {
    throw new HttpError(400, 'Please enter a glucose value.', 'value');
  }
  // Only plain digits count: rejects "12.5", "1e2", "abc", "-5".
  const text = String(raw).trim();
  const value = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
    throw new HttpError(400, RANGE_MESSAGE, 'value');
  }

  if (!SLOT_KEYS.includes(slot)) throw new HttpError(400, 'Please choose a time slot.', 'slot');

  if (!isValidDate(date)) throw new HttpError(400, 'Please enter a valid date.', 'date');
  if (date > today) throw new HttpError(400, 'Date cannot be in the future.', 'date'); // YYYY-MM-DD sorts like dates

  return { value, slot, date };
}
