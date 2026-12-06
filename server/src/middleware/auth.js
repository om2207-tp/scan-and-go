import jwt from 'jsonwebtoken';
import { config } from '../config.js';

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

export function requireAdmin(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ message: 'Please log in as admin' });

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.role !== 'admin') throw new Error('Not an admin');
    req.admin = payload;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

export function requireCustomer(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ message: 'Please log in' });

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.role !== 'customer') throw new Error('Not a customer');
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

export function optionalCustomer(req, res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.role === 'customer') req.user = payload;
  } catch {
    // Guest checkout still works if the token is stale
  }
  next();
}
