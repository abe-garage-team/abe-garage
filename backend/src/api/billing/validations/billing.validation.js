import { body, param } from 'express-validator';
import { BadRequestError } from '../../../utils/errors/index.js';
import { validationHandler } from '../../../middleware/validation-handler.js';
import {
  rejectUnknownQueryFields,
  rejectUnknownBodyFields,
} from '../../../middleware/validators.js';

function noInvoiceBody(req, _res, next) {
  // Reject even {} and unparsed content types: invoice endpoints take no client financial data.
  if (Number(req.get('Content-Length') || 0) > 0 || req.get('Transfer-Encoding')) {
    return next(new BadRequestError('This request must not include a body'));
  }
  next();
}

export const issueInvoiceValidation = [
  noInvoiceBody,
  rejectUnknownQueryFields([]),
  param('order_id')
    .isInt({ min: 1, max: 4294967295 })
    .withMessage('Order ID must be a positive integer')
    .bail()
    .toInt(),
  validationHandler,
];

// Both endpoints accept only the validated path ID, without a body or query fields.
export const getInvoiceValidation = [...issueInvoiceValidation];

export const recordCashPaymentValidation = [
  rejectUnknownBodyFields(['paid']),
  rejectUnknownQueryFields([]),
  param('order_id')
    .isInt({ min: 1, max: 4294967295 })
    .withMessage('Order ID must be a positive integer')
    .bail()
    .toInt(),
  body('paid')
    .custom((value) => value === true)
    .withMessage('paid must be true'),
  validationHandler,
];
