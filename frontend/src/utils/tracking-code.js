// Customers may paste the code itself or the full link supplied by the garage.
export function readTrackingCode(value) {
  const text = String(value || '').trim();
  if (/^[a-f0-9]{64}$/.test(text)) return text;
  try {
    const url = new URL(text);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    const match = /^\/order-status\/([a-f0-9]{64})\/?$/.exec(url.pathname);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}
