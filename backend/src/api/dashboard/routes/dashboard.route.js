import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { ROLES } from '../../../constants/roles.js';
import { getDashboardValidation } from '../validations/dashboard.validation.js';
import { getDashboardController } from '../controller/dashboard.controller.js';

const router = Router();
router.get(
  '/',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  getDashboardValidation,
  getDashboardController,
);
export default router;
