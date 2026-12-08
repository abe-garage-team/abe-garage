import { apiRequest } from './core/api-client.js';

// BE-036: the signed-in technician's job lines on approved / in-progress / completed orders.
export async function fetchMyJobs({ line_status, page = 1, limit = 10, signal } = {}) {
  const response = await apiRequest('/my-jobs', { query: { line_status, page, limit }, signal });
  return response.data; // { jobs, pagination }
}

// BE-037: 0 → 1 (start) → 2 (done). Same status again is a no-op on the server.
export async function updateJobStatus(lineId, lineStatus) {
  const response = await apiRequest(`/order-lines/${lineId}/status`, {
    method: 'PATCH',
    body: { line_status: lineStatus },
  });
  return response.data;
}

// BE-038: the technician's work note on a line.
export async function updateJobNote(lineId, technicianNote) {
  const response = await apiRequest(`/order-lines/${lineId}/note`, {
    method: 'PATCH',
    body: { technician_note: technicianNote },
  });
  return response.data;
}
