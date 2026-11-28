import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { ROLES } from '../../../constants/roles.js';
import { issueInvoiceValidation, getInvoiceValidation } from '../validations/billing.validation.js';
import { issueInvoiceController, getInvoiceController } from '../controller/billing.controller.js';

const router = Router();

// Mounted at /api/orders; payment is a separate BE-042 task.
router.post(
  '/:order_id/invoice',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  issueInvoiceValidation,
  issueInvoiceController,
);

router.get(
  '/:order_id/invoice',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  getInvoiceValidation,
  getInvoiceController,
);

export default router;
