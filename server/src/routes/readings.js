import { Router } from 'express';
import { pool } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { isValidDate, todayIn } from '../dates.js';
import { SLOTS, SLOT_KEYS, MAX_PER_DAY, parseReadingInput } from '../validation.js';

const router = Router();

const toDto = (r) => ({ id: r.id, date: r.reading_date, slot: r.slot, slotLabel: SLOTS[r.slot], value: r.value });

// "a Morning (fasting) reading" / "an After lunch reading"
const duplicate = (slot) => new HttpError(409, `You already have ${/^[aeiou]/i.test(SLOTS[slot]) ? 'an' : 'a'} ${SLOTS[slot]} reading for this date.`, 'slot');

// Checks the rules that depend on the user's OTHER readings that day.
// `excludeId` is the reading being edited, so it does not conflict with itself.
async function assertDayRules(userId, { date, slot }, excludeId = 0) {
  const { rows } = await pool.query(
    'SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
    [userId, date, excludeId],
  );
  // Max-per-day is checked first. Otherwise, with 4 slots, it could never be the message shown.
  if (rows.length >= MAX_PER_DAY) throw new HttpError(409, 'You can add only 4 readings per day.', 'date');
  if (rows.some((r) => r.slot === slot)) throw duplicate(slot);
}

function readId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Reading not found.');
  return id;
}

// GET /readings?page=1&limit=20&date=YYYY-MM-DD   (date is optional)
router.get('/', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const params = [req.userId];
  let where = 'user_id = $1';
  if (req.query.date !== undefined) {
    if (!isValidDate(req.query.date)) throw new HttpError(400, 'Please enter a valid date.', 'date');
    params.push(req.query.date);
    where += ` AND reading_date = $${params.length}`;
  }
  const { rows: [{ total }] } = await pool.query(`SELECT COUNT(*)::int AS total FROM readings WHERE ${where}`, params);
  const { rows } = await pool.query(
    `SELECT * FROM readings WHERE ${where}
     ORDER BY reading_date DESC, array_position($${params.length + 1}::text[], slot)
     LIMIT $${params.length + 2} OFFSET $${params.length + 3}`,
    [...params, SLOT_KEYS, limit, (page - 1) * limit],
  );
  res.json({ data: rows.map(toDto), page, limit, total });
});

router.post('/', async (req, res) => {
  const reading = parseReadingInput(req.body, todayIn(config.timezone));
  await assertDayRules(req.userId, reading);
  try {
    const { rows } = await pool.query(
      'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4) RETURNING *',
      [req.userId, reading.date, reading.slot, reading.value],
    );
    res.status(201).json(toDto(rows[0]));
  } catch (err) {
    if (err.code === '23505') throw duplicate(reading.slot); // two requests raced; the database caught it
    throw err;
  }
});

router.put('/:id', async (req, res) => {
  const id = readId(req);
  const { rows: found } = await pool.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
  if (!found.length) throw new HttpError(404, 'Reading not found.');

  const reading = parseReadingInput(req.body, todayIn(config.timezone));
  await assertDayRules(req.userId, reading, id);
  try {
    const { rows } = await pool.query(
      'UPDATE readings SET reading_date = $1, slot = $2, value = $3, updated_at = now() WHERE id = $4 AND user_id = $5 RETURNING *',
      [reading.date, reading.slot, reading.value, id, req.userId],
    );
    res.json(toDto(rows[0]));
  } catch (err) {
    if (err.code === '23505') throw duplicate(reading.slot);
    throw err;
  }
});

router.delete('/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [readId(req), req.userId]);
  if (!rowCount) throw new HttpError(404, 'Reading not found.');
  res.status(204).end();
});

export default router;
