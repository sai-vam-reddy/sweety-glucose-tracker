import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { HttpError } from './errors.js';

export const signToken = (userId) => jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: '7d' });

// Puts the logged-in user's id on req.userId. Every query then filters by it,
// which is what keeps users from seeing each other's readings.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in.'));
  try {
    req.userId = Number(jwt.verify(token, config.jwtSecret).sub);
    next();
  } catch {
    next(new HttpError(401, 'Your session has expired. Please log in again.'));
  }
}
