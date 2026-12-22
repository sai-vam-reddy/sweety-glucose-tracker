import bcrypt from 'bcrypt';
import { pool } from '../src/db.js';
import { config } from '../src/config.js';
import { todayIn } from '../src/dates.js';
import { SLOT_KEYS } from '../src/validation.js';

// Demo account. Safe to run again: the demo user's readings are replaced.
const DEMO = { name: 'Demo Patient', email: 'demo@sweety.app', password: 'Demo@1234' };

// Same numbers every run (a tiny seeded random generator), so screenshots stay stable.
let seed = 42;
const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const baseline = { morning: 105, after_breakfast: 150, after_lunch: 140, after_dinner: 135 };

const addDays = (date, n) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const hash = await bcrypt.hash(DEMO.password, 10);
const { rows: [user] } = await pool.query(
  `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
   ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
   RETURNING id`,
  [DEMO.name, DEMO.email, hash],
);
await pool.query('DELETE FROM readings WHERE user_id = $1', [user.id]);

const today = todayIn(config.timezone);
let count = 0;
// 65 days back covers the previous month, this month so far, and a bit more.
for (let back = 64; back >= 0; back--) {
  const date = addDays(today, -back);
  for (const slot of SLOT_KEYS) {
    if (random() < 0.15) continue; // some missed readings, like real life
    const value = Math.round(baseline[slot] + (random() - 0.5) * 70);
    await pool.query('INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)', [user.id, date, slot, value]);
    count++;
  }
}
console.log(`Seeded ${DEMO.email} / ${DEMO.password} with ${count} readings.`);
await pool.end();
