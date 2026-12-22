import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { HttpError } from '../errors.js';
import { signToken } from '../auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res) => {
  const body = req.body ?? {};
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (!name) throw new HttpError(400, 'Please enter your name.', 'name');
  if (name.length > 100) throw new HttpError(400, 'Name is too long.', 'name');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.', 'email');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.', 'password');
  if (password.length > 72) throw new HttpError(400, 'Password must be at most 72 characters.', 'password'); // bcrypt ignores the rest

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash],
    );
    res.status(201).json({ token: signToken(rows[0].id), user: rows[0] });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'An account with this email already exists.', 'email');
    throw err;
  }
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  const { rows } = await pool.query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]);
  const user = rows[0];
  // Same message for "no such email" and "wrong password", so the API does not reveal which emails exist.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
});

export default router;
