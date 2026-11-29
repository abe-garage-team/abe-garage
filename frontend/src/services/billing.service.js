import { apiRequest } from './core/api-client.js';

export async function fetchInvoice(orderId, { signal } = {}) {
  const response = await apiRequest(`/orders/${orderId}/invoice`, { signal, cache: 'no-store' });
  return response.data;
}

export async function issueInvoice(orderId) {
  const response = await apiRequest(`/orders/${orderId}/invoice`, { method: 'POST' });
  return response.data;
}

export async function recordCashPayment(orderId) {
  const response = await apiRequest(`/orders/${orderId}/payment`, {
    method: 'PATCH',
    body: { paid: true },
  });
  return response.data;
}
