import { publicOrderStatusService } from '../service/tracking.service.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

export const publicOrderStatusController = asyncHandler(async (req, res) => {
  const order = await publicOrderStatusService(req.params.order_hash);
  return respond(res, order, 'Read private-link customer order status successful');
});
