// All dates are plain 'YYYY-MM-DD' strings. We never use local-time Date objects,
// so a server in another time zone cannot shift a reading to the wrong day.

const pad = (n) => String(n).padStart(2, '0');
const format = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; // rejects 2026-02-30
}

// "Today" as seen in the configured time zone.
export function todayIn(timeZone) {
  return new Date().toLocaleDateString('en-CA', { timeZone }); // en-CA prints YYYY-MM-DD
}

// Date ranges for the three reports, for a selected date.
export function reportRanges(date) {
  const [y, m] = date.split('-').map(Number);
  const prevYear = m === 1 ? y - 1 : y;
  const prevMonth = m === 1 ? 12 : m - 1;
  const lastDayPrev = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate(); // day 0 = last day of that month
  return {
    daily: { from: date, to: date },
    monthToDate: { from: format(y, m, 1), to: date },
    monthly: { from: format(prevYear, prevMonth, 1), to: format(prevYear, prevMonth, lastDayPrev) },
  };
}
