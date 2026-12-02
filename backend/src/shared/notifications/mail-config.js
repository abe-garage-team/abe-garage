// SMTP values are server-only. Never include their values in errors or logs.
export function buildSmtpOptions(source = process.env) {
  const host = source.SMTP_HOST?.trim();
  if (!host || !source.MAIL_FROM?.trim())
    throw new Error('Set SMTP_HOST and MAIL_FROM in backend/.env');
  const port = Number(source.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('SMTP_PORT must be an integer between 1 and 65535');
  if (source.SMTP_SECURE && !['true', 'false'].includes(source.SMTP_SECURE))
    throw new Error('SMTP_SECURE must be true or false');
  const secure = source.SMTP_SECURE ? source.SMTP_SECURE === 'true' : port === 465;
  if ((port === 465 && !secure) || (port === 587 && secure))
    throw new Error('Use SMTP_SECURE=true for port 465 or false for port 587');
  const user = source.SMTP_USER?.trim();
  const gmail = host.toLowerCase() === 'smtp.gmail.com';
  // Google displays App Passwords in groups; pasted spaces are not part of the password.
  const pass = gmail ? source.SMTP_PASSWORD?.replace(/\s/g, '') : source.SMTP_PASSWORD;
  if (Boolean(user) !== Boolean(pass) || (gmail && !user))
    throw new Error('Set both SMTP_USER and SMTP_PASSWORD (Gmail requires an App Password)');
  return {
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    dnsTimeout: 5000,
  };
}

export function validateMailFrontend(frontendUrl) {
  let url;
  try {
    url = new URL(frontendUrl);
  } catch {
    throw new Error('FRONTEND_URL must be an absolute HTTPS URL');
  }
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('FRONTEND_URL must use HTTPS without embedded credentials');
}
