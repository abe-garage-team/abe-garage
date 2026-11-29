import { getDashboardService } from '../service/dashboard.service.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

export const getDashboardController = asyncHandler(async (_req, res) => {
  const dashboard = await getDashboardService();
  res.set('Cache-Control', 'no-store');
  return respond(res, dashboard, 'Read operational dashboard successful');
});
