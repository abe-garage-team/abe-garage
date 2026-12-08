import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmtpOptions,
  validateMailFrontend,
} from '../../src/shared/notifications/mail-config.js';
const gmail = {
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'sender@gmail.com',
  SMTP_PASSWORD: 'abcd efgh ijkl mnop',
  MAIL_FROM: 'Abe Garage <sender@gmail.com>',
};
test('Gmail uses TLS and removes App Password display spaces', () => {
  const options = buildSmtpOptions(gmail);
  assert.equal(options.secure, true);
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  assert.equal(options.auth.user, 'sender@gmail.com');
  assert.equal(options.socketTimeout, 10000);
});
test('submission port 587 requires STARTTLS and 465 defaults to immediate TLS', () => {
  assert.equal(
    buildSmtpOptions({ ...gmail, SMTP_PORT: '587', SMTP_SECURE: 'false' }).requireTLS,
    true,
  );
  assert.equal(buildSmtpOptions({ ...gmail, SMTP_SECURE: '' }).secure, true);
});
test('rejects incomplete credentials, invalid ports and mismatched TLS modes', () => {
  for (const change of [
    { SMTP_HOST: '' },
    { MAIL_FROM: '' },
    { SMTP_USER: '' },
    { SMTP_PASSWORD: '' },
    { SMTP_PORT: '0' },
    { SMTP_PORT: '70000' },
    { SMTP_PORT: 'abc' },
    { SMTP_SECURE: 'yes' },
    { SMTP_SECURE: 'false' },
    { SMTP_PORT: '587' },
  ])
    assert.throws(() => buildSmtpOptions({ ...gmail, ...change }));
});
test('real email requires HTTPS without embedded credentials', () => {
  validateMailFrontend('https://localhost:5173');
  for (const value of ['http://localhost:5173', 'not a URL', 'https://user:pass@example.com'])
    assert.throws(() => validateMailFrontend(value));
});
