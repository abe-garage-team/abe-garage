import { Router } from 'express';
import { publicLookupRateLimit } from '../../../middleware/rate-limits.js';
import { publicOrderStatusValidation } from '../validations/tracking.validation.js';
import { publicOrderStatusController } from '../controller/tracking.controller.js';

const router = Router();
// Public bearer-link lookup; malformed attempts also count toward the IP limit.
router.get(
  '/:order_hash',
  publicLookupRateLimit,
  publicOrderStatusValidation,
  publicOrderStatusController,
);
export default router;
