import { apiRequest } from './core/api-client.js';

export async function fetchDashboard({ signal } = {}) {
  const response = await apiRequest('/dashboard', { signal, cache: 'no-store' });
  return response.data;
}
