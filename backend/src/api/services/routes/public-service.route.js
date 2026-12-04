import { Router } from 'express';
import { validationHandler } from '../../../middleware/validation-handler.js';
import { publicServicesValidation } from '../validations/service.validation.js';
import { listPublicServices } from '../controller/service.controller.js';

const router = Router();

// BE-028: List active services for the public marketing site (no auth required)
router.get('/', publicServicesValidation, validationHandler, listPublicServices);

export default router;
