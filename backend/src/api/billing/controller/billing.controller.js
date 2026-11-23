import { matchedData } from 'express-validator';
import {
  issueInvoiceService,
  getInvoiceService,
  recordCashPaymentService,
} from '../service/billing.service.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

export const issueInvoiceController = asyncHandler(async (req, res) => {
  const { order_id } = matchedData(req, { locations: ['params'] });
  const { created, invoice } = await issueInvoiceService(order_id, req.user.employee_id);
  return respond(res, invoice, 'Issue immutable invoice successful', created ? 201 : 200);
});

export const getInvoiceController = asyncHandler(async (req, res) => {
  const { order_id } = matchedData(req, { locations: ['params'] });
  const invoice = await getInvoiceService(order_id);
  return respond(res, invoice, 'Read issued invoice successful');
});

export const recordCashPaymentController = asyncHandler(async (req, res) => {
  const { order_id } = matchedData(req, { locations: ['params'] });
  const payment = await recordCashPaymentService(order_id, req.user.employee_id);
  return respond(res, payment, 'Record cash payment successful');
});
