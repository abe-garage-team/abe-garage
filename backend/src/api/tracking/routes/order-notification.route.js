import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { ROLES } from '../../../constants/roles.js';
import { resendEmailRateLimit } from '../../../middleware/rate-limits.js';
import { resendStatusEmailValidation } from '../validations/tracking.validation.js';
import { resendStatusEmailController } from '../controller/tracking.controller.js';

const router = Router();
// Mounted at /api/orders; public tracking remains in its own router.
router.post(
  '/:order_id/resend-email',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  resendStatusEmailValidation,
  resendEmailRateLimit,
  resendStatusEmailController,
);
export default router;
