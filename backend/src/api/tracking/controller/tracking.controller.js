import { publicOrderStatusService, resendStatusEmailService } from '../service/tracking.service.js';
import { matchedData } from 'express-validator';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

export const publicOrderStatusController = asyncHandler(async (req, res) => {
  const order = await publicOrderStatusService(req.params.order_hash);
  return respond(res, order, 'Read private-link customer order status successful');
});

export const resendStatusEmailController = asyncHandler(async (req, res) => {
  const { order_id } = matchedData(req, { locations: ['params'] });
  const result = await resendStatusEmailService(order_id, req.user.employee_id);
  return respond(res, result, 'Resend order tracking email successful');
});
