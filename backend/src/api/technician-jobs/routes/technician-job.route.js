import { Router } from 'express';
import { authenticate } from '../../../middleware/authentication.js';
import { hasRole } from '../../../middleware/authorization.js';
import { validationHandler } from '../../../middleware/validation-handler.js';
import { ROLES } from '../../../constants/roles.js';
import {
  assignTechnicianValidation,
  updateJobStatusValidation,
  jobNoteValidation,
} from '../validations/technician-job.validation.js';
import {
  assignTechnician,
  updateJobStatus,
  updateJobNote,
} from '../controller/technician-job.controller.js';

const router = Router();

// BE-035: Assign an active technician to an order line (Manager or Admin only)
router.patch(
  '/:line_id/technician',
  authenticate,
  hasRole(ROLES.MANAGER, ROLES.ADMIN),
  assignTechnicianValidation,
  validationHandler,
  assignTechnician,
);

// BE-037: Start or finish a job line (Any active staff — ownership checked in service)
router.patch(
  '/:line_id/status',
  authenticate,
  updateJobStatusValidation,
  validationHandler,
  updateJobStatus,
);

// BE-038: Add or edit a technician work note (Any active staff — ownership checked in service)
router.patch(
  '/:line_id/note',
  authenticate,
  jobNoteValidation,
  validationHandler,
  updateJobNote,
);

export default router;