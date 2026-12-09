import { apiRequest } from './core/api-client.js';

// BE-035: Manager/Admin assign an active technician to one job line.
export async function assignTechnician(lineId, technicianId) {
  const response = await apiRequest(`/order-lines/${lineId}/technician`, {
    method: 'PATCH',
    body: { technician_id: technicianId },
  });
  return response.data; // { line_id, order_id, technician_id, technician_name }
}
