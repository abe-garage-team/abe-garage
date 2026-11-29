import { body, param, query } from 'express-validator';

// Validation rules for creating a repair service (BE-025)
export const createServiceValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Service name is required')
    .isLength({ max: 150 })
    .withMessage('Service name cannot exceed 150 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),

  body('price')
    .notEmpty()
    .withMessage('Price is required')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),

  body('labor_hours')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Labor hours must be a non-negative number'),

  body('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean value'),
];

// Validation rules for listing the staff service catalogue (BE-026)
export const listServicesValidation = [
  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string')
    .isLength({ max: 100 })
    .withMessage('Search cannot exceed 100 characters'),

  query('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean value'),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100'),
];

// Validation rules for editing or deactivating a repair service (BE-027)
export const updateServiceValidation = [
  param('service_id')
    .isInt({ min: 1 })
    .withMessage('Service ID must be a positive integer'),

  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Service name cannot be empty')
    .isLength({ max: 150 })
    .withMessage('Service name cannot exceed 150 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),

  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),

  body('labor_hours')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Labor hours must be a non-negative number'),

  body('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean value'),

  body().custom((value, { req }) => {
    const allowedFields = ['name', 'description', 'price', 'labor_hours', 'active'];
    const keys = Object.keys(req.body || {});

    if (keys.length === 0) {
      throw new Error('At least one field must be provided for update');
    }

    const unknownFields = keys.filter((key) => !allowedFields.includes(key));
    if (unknownFields.length > 0) {
      throw new Error(`Unknown fields are not allowed: ${unknownFields.join(', ')}`);
    }

    return true;
  }),
];

// Validation rules for listing public services (BE-028)
export const publicServicesValidation = [
  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string')
    .isLength({ max: 100 })
    .withMessage('Search cannot exceed 100 characters'),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100'),
];