// Dates are shown the same way everywhere, in the viewer's local time:
// "2026-11-19T14:03:00.000Z" -> "Nov 19, 2026 · 14:03" and "Nov 19, 2026".
const DATE_OPTIONS = { year: 'numeric', month: 'short', day: 'numeric' };
const TIME_OPTIONS = { hour: '2-digit', minute: '2-digit', hour12: false };

function parse(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(iso) {
  const d = parse(iso);
  return d ? d.toLocaleDateString('en-CA', DATE_OPTIONS) : '—';
}

export function formatDateTime(iso) {
  const d = parse(iso);
  if (!d) return iso ? String(iso) : '—';
  return `${d.toLocaleDateString('en-CA', DATE_OPTIONS)} · ${d.toLocaleTimeString('en-CA', TIME_OPTIONS)}`;
}
