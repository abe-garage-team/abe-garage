import * as technicianJobService from '../service/technician-job.service.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { respond } from '../../../utils/respond.js';

// Controller to handle assigning a technician to an order line (BE-035)
export const assignTechnician = asyncHandler(async (req, res) => {
  const { line_id } = req.params;
  const { technician_id } = req.body;

  const result = await technicianJobService.assignTechnician(line_id, technician_id, req.user);

  return respond(res, result, 'Assign technician to order line successful', 200);
});

// Controller to handle starting or finishing a job line (BE-037)
export const updateJobStatus = asyncHandler(async (req, res) => {
  const { line_id } = req.params;
  const { line_status } = req.body;

  const result = await technicianJobService.updateJobStatus(
    line_id,
    Number(line_status),
    req.user, // { employee_id, role_id } — ownership checked in service
  );

  return respond(res, result, 'Update job line status successful', 200);
});

// Controller to handle adding or editing a technician work note (BE-038)
export const updateJobNote = asyncHandler(async (req, res) => {
  const { line_id } = req.params;
  const { technician_note } = req.body;

  const result = await technicianJobService.updateJobNote(
    line_id,
    technician_note,
    req.user, // { employee_id, role_id } — ownership checked in service
  );

  return respond(res, result, 'Add or edit technician work note successful', 200);
});

// Controller to handle listing the technician's personal job queue (BE-036)
export const listMyJobs = asyncHandler(async (req, res) => {
  const { line_status, page, limit } = req.query;

  const result = await technicianJobService.listMyJobs(req.user.employee_id, {
    line_status,
    page,
    limit,
  });

  return respond(res, result, 'List assigned jobs successful', 200);
});
