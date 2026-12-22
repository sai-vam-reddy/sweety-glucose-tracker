import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import { config } from '../src/config.js';
import { todayIn } from '../src/dates.js';

// Runs against TEST_DATABASE_URL. Tables are emptied before every test.
const app = createApp();
const api = () => request(app);

before(async () => {
  const fs = await import('node:fs');
  await pool.query(fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
});
beforeEach(() => pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE'));
after(() => pool.end());

async function signUp(email = 'a@test.com', name = 'Asha') {
  const res = await api().post('/auth/register').send({ name, email, password: 'password123' });
  assert.equal(res.status, 201);
  return { token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
}
const add = (auth, body) => api().post('/readings').set(auth).send(body);
const DAY = '2025-10-15'; // a fixed date in the past, so these tests never expire

test('register stores a bcrypt hash, never the password', async () => {
  await signUp();
  const { rows } = await pool.query('SELECT password_hash FROM users');
  assert.notEqual(rows[0].password_hash, 'password123');
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test('login works with the right password only', async () => {
  await signUp('a@test.com');
  assert.equal((await api().post('/auth/login').send({ email: 'A@Test.com', password: 'password123' })).status, 200);
  assert.equal((await api().post('/auth/login').send({ email: 'a@test.com', password: 'wrong' })).status, 401);
  assert.equal((await api().post('/auth/login').send({ email: 'nobody@test.com', password: 'password123' })).status, 401);
});

test('register rejects duplicate emails and weak input', async () => {
  await signUp('a@test.com');
  const dup = await api().post('/auth/register').send({ name: 'X', email: 'a@test.com', password: 'password123' });
  assert.equal(dup.status, 409);
  assert.equal((await api().post('/auth/register').send({ name: 'X', email: 'nope', password: 'password123' })).status, 400);
  assert.equal((await api().post('/auth/register').send({ name: 'X', email: 'b@test.com', password: 'short' })).status, 400);
});

test('readings and reports need a login', async () => {
  assert.equal((await api().get('/readings')).status, 401);
  assert.equal((await api().get('/reports')).status, 401);
  assert.equal((await api().get('/readings').set({ Authorization: 'Bearer junk' })).status, 401);
});

test('add a reading, then list it', async () => {
  const { auth } = await signUp();
  const res = await add(auth, { date: DAY, slot: 'after_lunch', value: 140 });
  assert.equal(res.status, 201);
  assert.equal(res.body.slotLabel, 'After lunch');
  const list = await api().get(`/readings?date=${DAY}`).set(auth);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.data[0].value, 140);
});

test('validation messages reach the API caller', async () => {
  const { auth } = await signUp();
  const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  assert.equal((await add(auth, { date: DAY, slot: 'morning' })).body.error, 'Please enter a glucose value.');
  assert.equal((await add(auth, { date: DAY, slot: 'morning', value: 700 })).body.error, 'Value must be between 40 and 600 mg/dl.');
  assert.equal((await add(auth, { date: tomorrow, slot: 'morning', value: 100 })).body.error, 'Date cannot be in the future.');
  assert.equal((await add(auth, { date: todayIn(config.timezone), slot: 'morning', value: 100 })).status, 201); // today is allowed
});

test('only one reading per slot per day', async () => {
  const { auth } = await signUp();
  await add(auth, { date: DAY, slot: 'after_lunch', value: 140 });
  const dup = await add(auth, { date: DAY, slot: 'after_lunch', value: 150 });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'You already have an After lunch reading for this date.');
  await add(auth, { date: DAY, slot: 'morning', value: 100 });
  assert.equal((await add(auth, { date: DAY, slot: 'morning', value: 100 })).body.error, 'You already have a Morning (fasting) reading for this date.');
  assert.equal((await add(auth, { date: '2025-10-16', slot: 'after_lunch', value: 150 })).status, 201); // other day is fine
});

test('maximum 4 readings per day', async () => {
  const { auth } = await signUp();
  for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
    assert.equal((await add(auth, { date: DAY, slot, value: 100 })).status, 201);
  }
  const fifth = await add(auth, { date: DAY, slot: 'morning', value: 100 });
  assert.equal(fifth.status, 409);
  assert.equal(fifth.body.error, 'You can add only 4 readings per day.');
});

test('two simultaneous requests for the same slot cannot both succeed', async () => {
  const { auth } = await signUp();
  const results = await Promise.all([1, 2, 3].map(() => add(auth, { date: DAY, slot: 'morning', value: 100 })));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM readings');
  assert.equal(rows[0].n, 1);
});

test('edit a reading, including the rules', async () => {
  const { auth } = await signUp();
  const a = (await add(auth, { date: DAY, slot: 'morning', value: 100 })).body;
  await add(auth, { date: DAY, slot: 'after_lunch', value: 140 });

  const edited = await api().put(`/readings/${a.id}`).set(auth).send({ date: DAY, slot: 'morning', value: 111 });
  assert.equal(edited.status, 200); // keeping its own slot is not a duplicate
  assert.equal(edited.body.value, 111);

  const clash = await api().put(`/readings/${a.id}`).set(auth).send({ date: DAY, slot: 'after_lunch', value: 111 });
  assert.equal(clash.body.error, 'You already have an After lunch reading for this date.');
  const bad = await api().put(`/readings/${a.id}`).set(auth).send({ date: DAY, slot: 'morning', value: 5 });
  assert.equal(bad.status, 400);
});

test('delete a reading', async () => {
  const { auth } = await signUp();
  const a = (await add(auth, { date: DAY, slot: 'morning', value: 100 })).body;
  assert.equal((await api().delete(`/readings/${a.id}`).set(auth)).status, 204);
  assert.equal((await api().delete(`/readings/${a.id}`).set(auth)).status, 404);
});

test('users cannot see, edit or delete each other\'s readings', async () => {
  const alice = await signUp('alice@test.com');
  const bob = await signUp('bob@test.com');
  const r = (await add(alice.auth, { date: DAY, slot: 'morning', value: 100 })).body;

  assert.equal((await api().get('/readings').set(bob.auth)).body.total, 0);
  assert.equal((await api().put(`/readings/${r.id}`).set(bob.auth).send({ date: DAY, slot: 'morning', value: 99 })).status, 404);
  assert.equal((await api().delete(`/readings/${r.id}`).set(bob.auth)).status, 404);
  assert.equal((await api().get(`/reports?date=${DAY}`).set(bob.auth)).body.daily.count, 0);
  assert.equal((await api().get('/readings').set(alice.auth)).body.total, 1);
});

test('pagination', async () => {
  const { auth } = await signUp();
  for (let d = 1; d <= 5; d++) await add(auth, { date: `2025-10-0${d}`, slot: 'morning', value: 100 + d });
  const page = await api().get('/readings?page=2&limit=2').set(auth);
  assert.equal(page.body.total, 5);
  assert.equal(page.body.data.length, 2);
  assert.deepEqual(page.body.data.map((r) => r.date), ['2025-10-03', '2025-10-02']); // newest first
});

test('reports: daily, month-to-date and previous month', async () => {
  const { auth } = await signUp();
  const rows = [
    ['2025-09-10', 'morning', 100], ['2025-09-30', 'after_dinner', 201], // previous month (September)
    ['2025-10-01', 'morning', 90],                                       // month-to-date only
    ['2025-10-15', 'morning', 110], ['2025-10-15', 'after_lunch', 151], // the selected day
    ['2025-10-16', 'morning', 500],                                       // after the selected day: excluded
  ];
  for (const [date, slot, value] of rows) assert.equal((await add(auth, { date, slot, value })).status, 201);

  const { body } = await api().get('/reports?date=2025-10-15').set(auth);

  assert.deepEqual(body.daily, {
    from: '2025-10-15', to: '2025-10-15', count: 2, highest: 151, lowest: 110, average: 130.5,
    readings: [{ slot: 'morning', slotLabel: 'Morning (fasting)', value: 110 }, { slot: 'after_lunch', slotLabel: 'After lunch', value: 151 }],
  });
  assert.deepEqual(body.monthToDate, { from: '2025-10-01', to: '2025-10-15', count: 3, highest: 151, lowest: 90, average: 117, });
  assert.deepEqual(body.monthly, { from: '2025-09-01', to: '2025-09-30', count: 2, highest: 201, lowest: 100, average: 150.5 });
});

test('reports round the average to 1 decimal and handle empty periods', async () => {
  const { auth } = await signUp();
  for (const [slot, value] of [['morning', 100], ['after_lunch', 101], ['after_dinner', 101]]) await add(auth, { date: DAY, slot, value });
  assert.equal((await api().get(`/reports?date=${DAY}`).set(auth)).body.daily.average, 100.7); // 100.666...

  const empty = (await api().get('/reports?date=2024-01-15').set(auth)).body;
  assert.deepEqual([empty.daily.count, empty.daily.highest, empty.daily.lowest, empty.daily.average], [0, null, null, null]);
  assert.deepEqual(empty.daily.readings, []);
  assert.equal((await api().get('/reports?date=nonsense').set(auth)).status, 400);
});
