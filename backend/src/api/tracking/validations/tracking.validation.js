import { param } from 'express-validator';
import { validationHandler } from '../../../middleware/validation-handler.js';
import { NotFoundError, BadRequestError } from '../../../utils/errors/index.js';
import { rejectUnknownQueryFields } from '../../../middleware/validators.js';

function validateHash(req, _res, next) {
  if (!/^[a-f0-9]{64}$/.test(req.params.order_hash))
    return next(new NotFoundError('Order not found'));
  next();
}
function noBody(req, _res, next) {
  if (Number(req.get('Content-Length') || 0) > 0 || req.get('Transfer-Encoding')) {
    return next(new BadRequestError('This request must not include a body'));
  }
  next();
}
export const publicOrderStatusValidation = [validateHash, noBody, rejectUnknownQueryFields([])];

export const resendStatusEmailValidation = [
  noBody,
  rejectUnknownQueryFields([]),
  param('order_id')
    .isInt({ min: 1, max: 4294967295 })
    .withMessage('Order ID must be a positive integer')
    .bail()
    .toInt(),
  validationHandler,
];
