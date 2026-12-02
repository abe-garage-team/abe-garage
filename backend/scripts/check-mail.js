import { env } from '../src/config/env.js';
import { createMailTransport } from '../src/shared/notifications/transport.js';
import { validateMailFrontend } from '../src/shared/notifications/mail-config.js';

// Verifies SMTP connectivity/authentication; it never sends a message or prints credentials.
let transport;
try {
  if (env.mailAdapter !== 'smtp')
    throw new Error('Set MAIL_ADAPTER=smtp in backend/.env to enable real email');
  validateMailFrontend(env.frontendUrl);
  transport = createMailTransport();
  await transport.verify();
  console.log('SMTP connection and authentication succeeded. No email was sent.');
  console.log('Restart the API, then request a new reset link for an active staff account.');
} catch (error) {
  const hints = {
    EAUTH: 'Gmail rejected authentication. Check SMTP_USER and the Gmail App Password.',
    ECONNECTION: 'Cannot reach SMTP. Check the host, port and network connection.',
    ETIMEDOUT: 'SMTP timed out. Check the network and whether the SMTP port is blocked.',
    EDNS: 'SMTP hostname could not be resolved. Check SMTP_HOST and the network.',
    ESOCKET: 'SMTP TLS/connection failed. Check the port, secure setting and certificate trust.',
  };
  // Configuration errors are ours; provider errors may contain private information.
  console.error(
    error.code
      ? hints[error.code] || 'SMTP verification failed. Check provider settings.'
      : error.message,
  );
  process.exitCode = 1;
} finally {
  transport?.close();
}
