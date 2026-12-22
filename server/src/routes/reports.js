import { Router } from 'express';
import { pool } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { isValidDate, reportRanges, todayIn } from '../dates.js';
import { SLOTS, SLOT_KEYS } from '../validation.js';

const router = Router();

// Highest, lowest, average (1 decimal) and count for one date range. All null/0 when empty.
async function stats(userId, { from, to }) {
  const { rows: [r] } = await pool.query(
    `SELECT COUNT(*)::int AS count, MAX(value) AS highest, MIN(value) AS lowest, ROUND(AVG(value), 1) AS average
     FROM readings WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to],
  );
  return {
    from, to,
    count: r.count,
    highest: r.highest,
    lowest: r.lowest,
    average: r.average === null ? null : Number(r.average), // pg returns numeric as a string
  };
}

// GET /reports?date=YYYY-MM-DD  (defaults to today)
router.get('/', async (req, res) => {
  const date = req.query.date ?? todayIn(config.timezone);
  if (!isValidDate(date)) throw new HttpError(400, 'Please enter a valid date.', 'date');

  const ranges = reportRanges(date);
  const [daily, monthToDate, monthly] = await Promise.all([
    stats(req.userId, ranges.daily),
    stats(req.userId, ranges.monthToDate),
    stats(req.userId, ranges.monthly),
  ]);

  const { rows } = await pool.query('SELECT slot, value FROM readings WHERE user_id = $1 AND reading_date = $2', [req.userId, date]);
  daily.readings = rows
    .sort((a, b) => SLOT_KEYS.indexOf(a.slot) - SLOT_KEYS.indexOf(b.slot))
    .map((r) => ({ slot: r.slot, slotLabel: SLOTS[r.slot], value: r.value }));

  res.json({ date, daily, monthToDate, monthly });
});

export default router;
