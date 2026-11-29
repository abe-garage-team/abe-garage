import { body, param, query } from 'express-validator';

// Validation rules for assigning a technician to an order line (BE-035)
export const assignTechnicianValidation = [
  param('line_id')
    .isInt({ min: 1 })
    .withMessage('Line ID must be a positive integer'),

  body('technician_id')
    .notEmpty()
    .withMessage('Technician ID is required')
    .isInt({ min: 1 })
    .withMessage('Technician ID must be a positive integer'),
];

// Validation rules for listing the technician's personal job queue (BE-036)
export const myJobsValidation = [
  query('line_status')
    .optional()
    .isIn(['0', '1', '2'])
    .withMessage('Line status must be 0, 1, or 2'),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100'),
];

// Validation rules for starting or finishing a job line (BE-037)
export const updateJobStatusValidation = [
  param('line_id')
    .isInt({ min: 1 })
    .withMessage('Line ID must be a positive integer'),

  body('line_status')
    .notEmpty()
    .withMessage('Line status is required')
    .isIn([0, 1, 2])
    .withMessage('Line status must be 0, 1, or 2'),
];

// Validation rules for adding or editing a technician work note (BE-038)
export const jobNoteValidation = [
  param('line_id')
    .isInt({ min: 1 })
    .withMessage('Line ID must be a positive integer'),

  body('technician_note')
    .notEmpty()
    .withMessage('Technician note is required')
    .isString()
    .withMessage('Technician note must be a string')
    .isLength({ max: 2000 })
    .withMessage('Technician note cannot exceed 2000 characters'),
];