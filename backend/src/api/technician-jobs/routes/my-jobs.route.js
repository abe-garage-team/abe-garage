import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { validationHandler } from '../../../middleware/validation-handler.js';
import { ROLES } from '../../../constants/roles.js';
import { myJobsValidation } from '../validations/technician-job.validation.js';
import { listMyJobs } from '../controller/technician-job.controller.js';

const router = Router();

// BE-036: List assigned jobs for the logged-in technician (Technician only)
router.get(
  '/',
  authenticate,
  hasRole(ROLES.TECHNICIAN),
  myJobsValidation,
  validationHandler,
  listMyJobs,
);

export default router;
