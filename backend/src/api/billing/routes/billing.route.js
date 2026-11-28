import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { ROLES } from '../../../constants/roles.js';
import {
  issueInvoiceValidation,
  getInvoiceValidation,
  recordCashPaymentValidation,
} from '../validations/billing.validation.js';
import {
  issueInvoiceController,
  getInvoiceController,
  recordCashPaymentController,
} from '../controller/billing.controller.js';

const router = Router();

// Mounted at /api/orders.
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

router.patch(
  '/:order_id/payment',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  recordCashPaymentValidation,
  recordCashPaymentController,
);

export default router;
