import * as serviceService from '../service/service.service.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

// Controller to handle creating a new repair service (BE-025)
export const createService = asyncHandler(async (req, res) => {
  const { name, description, price, labor_hours, active } = req.body;

  const service = await serviceService.createService(
    { name, description, price, labor_hours, active },
    req.employee.employee_id, // required for service_versions.created_by
  );

  return respond(res, service, 'Create repair service successful', 201);
});

// Controller to handle listing the staff service catalogue (BE-026)
export const listServices = asyncHandler(async (req, res) => {
  const { search, active, page, limit } = req.query;

  const result = await serviceService.listServices({ search, active, page, limit });

  return respond(res, result, 'List service catalogue successful', 200);
});

// Controller to handle editing or deactivating a repair service (BE-027)
export const updateService = asyncHandler(async (req, res) => {
  const { service_id } = req.params;
  const { name, description, price, labor_hours, active } = req.body;

  const updated = await serviceService.updateService(
    service_id,
    { name, description, price, labor_hours, active },
    req.employee.employee_id, // required for new service_versions.created_by
  );

  return respond(res, updated, 'Edit repair service successful', 200);
});

// Controller to handle listing public services for the marketing site (BE-028)
export const listPublicServices = asyncHandler(async (req, res) => {
  const { search, page, limit } = req.query;

  const result = await serviceService.listPublicServices({ search, page, limit });

  return respond(res, result, 'List public services successful', 200);
});