// MySQL DATETIME values in this project are written with UTC_TIMESTAMP(6) and read back as
// zone-less strings (dateStrings: true). Parsing them with new Date() would assume the server's
// local time zone; this helper pins them to UTC.
export function parseUtcDateTime(value) {
  if (value instanceof Date) return value;
  const text = String(value).trim().replace(' ', 'T');
  return new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(text) ? text : `${text}Z`);
}
