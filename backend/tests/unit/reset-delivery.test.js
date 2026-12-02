import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
process.env.MAIL_ADAPTER = 'fake';
const { createPasswordResetEmailSender } =
  await import('../../src/shared/notifications/notification.service.js');
const input = {
  to: 'staff@example.com',
  firstName: '<Sara>',
  resetUrl: 'https://localhost:5173/reset-password?token=private-token',
  expiresInMinutes: 15,
};
function sender(sendMail, warnings = []) {
  return createPasswordResetEmailSender({
    getTransport: () => ({ sendMail }),
    frontendUrl: 'https://localhost:5173',
    from: 'garage@example.com',
    warn: (entry) => warnings.push(entry),
  });
}
test('reset email passes through Nodemailer with the HTTPS link and escaped HTML', async () => {
  const transport = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: 'unix',
  });
  let raw;
  const send = sender(async (message) => {
    const result = await transport.sendMail(message);
    raw = result.message.toString();
    return { accepted: [message.to] };
  });
  assert.equal(await send(input), true);
  assert.match(raw, /Subject: Reset your Abe Garage password/);
  assert.match(raw, /&lt;Sara&gt;/);
  assert.match(raw, /https:\/\/localhost:5173\/reset-password/);
});
test('SMTP rejection and connection failure return false with token-free warnings', async () => {
  for (const sendMail of [
    async () => ({ accepted: [], rejected: [input.to] }),
    async () => {
      const error = new Error('private provider text');
      error.code = 'EAUTH';
      throw error;
    },
  ]) {
    const warnings = [];
    assert.equal(await sender(sendMail, warnings)(input), false);
    assert.equal(warnings.length, 1);
    const logged = JSON.stringify(warnings);
    for (const secret of ['private-token', input.to, 'private provider text'])
      assert.ok(!logged.includes(secret));
  }
});
test('invalid origins and HTTP never reach SMTP', async () => {
  let attempts = 0;
  const send = sender(async () => {
    attempts += 1;
    return { accepted: [input.to] };
  });
  for (const resetUrl of [
    'http://localhost:5173/reset-password?token=x',
    'https://other.example/reset-password?token=x',
  ])
    assert.equal(await send({ ...input, resetUrl }), false);
  assert.equal(attempts, 0);
});
