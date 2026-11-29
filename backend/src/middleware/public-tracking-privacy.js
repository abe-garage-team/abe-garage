import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors/index.js';

export function publicTrackingPrivacy(req, res, next) {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  // Set before body parsing so even early failures cannot log the bearer URL.
  req.logRoute = '/api/public/orders/:order_hash';
  if (env.isProduction && !req.secure) return next(new BadRequestError('HTTPS is required'));
  next();
}
