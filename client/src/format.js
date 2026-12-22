export const SLOTS = [
  ['morning', 'Morning (fasting)'],
  ['after_breakfast', 'After breakfast'],
  ['after_lunch', 'After lunch'],
  ['after_dinner', 'After dinner'],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'YYYY-MM-DD' -> '15 Oct 2026' (done by hand so time zones cannot shift the day)
export function prettyDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// ('2026-10-01','2026-10-15') -> '1 Oct – 15 Oct 2026'; a single day -> '15 Oct 2026'
export function prettyRange(from, to) {
  if (from === to) return prettyDate(to);
  const [y, m, d] = from.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} – ${prettyDate(to)}`;
}

export const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the browser's local time
