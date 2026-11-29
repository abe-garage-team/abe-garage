import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { validationHandler } from '../../../middleware/validation-handler.js';
import { ROLES } from '../../../constants/roles.js';
import {
  createServiceValidation,
  listServicesValidation,
  updateServiceValidation,
} from '../validations/service.validation.js';
import {
  createService,
  listServices,
  updateService,
} from '../controller/service.controller.js';

const router = Router();

// BE-025: Create a repair service (Admin only)
router.post(
  '/',
  authenticate,
  hasRole(ROLES.ADMIN),
  createServiceValidation,
  validationHandler,
  createService,
);

// BE-026: List staff service catalogue (Any active staff)
router.get('/', authenticate, listServicesValidation, validationHandler, listServices);

// BE-027: Edit or deactivate a repair service (Admin only)
router.patch(
  '/:service_id',
  authenticate,
  hasRole(ROLES.ADMIN),
  updateServiceValidation,
  validationHandler,
  updateService,
);

export default router;