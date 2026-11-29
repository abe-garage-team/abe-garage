import { apiRequest } from './core/api-client.js';

export async function fetchPublicOrder(orderHash, { signal } = {}) {
  const response = await apiRequest(`/public/orders/${encodeURIComponent(orderHash)}`, {
    authenticated: false,
    signal,
    cache: 'no-store',
  });
  return response.data;
}
