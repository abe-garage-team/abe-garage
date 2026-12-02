# Gmail password-reset email

Nodemailer is already installed in the backend. It sends through Gmail SMTP; it does not create a Gmail account or supply credentials. Fake mode records messages in memory and never reaches an inbox.

## 1. Create a Gmail App Password

Enable 2-Step Verification on the sending Google account, then create an App Password at https://myaccount.google.com/apppasswords. Some managed accounts do not offer App Passwords; the account administrator must allow a supported authentication method. Use the App Password, not your normal Google password. Do not paste credentials into chat, screenshots, commits or the frontend environment.

Google help: https://support.google.com/accounts/answer/185833

Nodemailer Gmail guide: https://nodemailer.com/guides/using-gmail

## 2. Configure the backend privately

Edit `backend/.env`:

```dotenv
MAIL_ADAPTER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-sending-account@gmail.com
SMTP_PASSWORD=your-google-app-password
MAIL_FROM="Abe Garage <your-sending-account@gmail.com>"
FRONTEND_URL=https://localhost:5173
CORS_ORIGIN=https://localhost:5173
```

Use the sending Gmail address in both SMTP_USER and MAIL_FROM. Pasted App Password display spaces are removed for smtp.gmail.com. Port 587 with SMTP_SECURE=false is also supported and requires STARTTLS. Certificate verification stays enabled. Incorrect SMTP settings fail server startup instead of silently disabling real mail.

## 3. Run the local HTTPS frontend

In `frontend/.env`, set:

```dotenv
DEV_HTTPS=true
VITE_API_BASE_URL=/api
```

Restart both processes with `npm run dev`. Open **https://localhost:5173**, not the old HTTP address. Vite creates a development-only self-signed certificate. Your browser may show a certificate warning; proceed only for your own localhost development server. No SMTP certificate checks are disabled. The `/api` proxy keeps frontend requests and session cookies on one browser origin while forwarding to the local API on port 5000.

These localhost links work only on the computer running the app. For deployment, use the actual public HTTPS frontend origin, a trusted certificate and your normal API/reverse-proxy configuration. Do not deploy Vite's development server or its self-signed certificate.

## 4. Check SMTP and request a fresh reset link

From the repository root:

```bash
npm run mail:check
```

This connects and authenticates without sending a message. A successful check establishes SMTP access, not inbox delivery or that the frontend is running. Restart the API after changing the environment. Then use Forgot password with the email of an **active employee account** stored in your database. The sender account and the employee account may be different. Check Inbox and Spam. Open the newest link within 15 minutes and choose a new password; previously requested or used tokens no longer work.

Forgot password intentionally returns the same public response for unknown/inactive accounts and delivery failures. It never discloses account existence. Server warnings contain safe event names/codes, not raw reset links, email bodies or SMTP credentials.

## Troubleshooting

- `EAUTH`: verify the Gmail address and App Password; password changes can revoke App Passwords.
- Connection/timeout: check internet access, firewall and SMTP port access.
- HTTPS configuration error: use the local HTTPS mode above or a real hosted HTTPS frontend. Merely changing the URL without running HTTPS does not work.
- Request blocked in the browser: confirm FRONTEND_URL/CORS_ORIGIN match https://localhost:5173 and VITE_API_BASE_URL is /api; restart the API and frontend.
- SMTP verification succeeds but no reset mail: confirm an active employee has that exact email, request a fresh link, inspect safe server warnings and check Spam. Gmail may apply sending limits or block suspicious logins.

## Verification performed

Automated checks cover Gmail TLS/ports/credentials, grouped App Password handling, actual Nodemailer message generation, SMTP acceptance/rejection/failure, HTML escaping and token-free warning metadata. Existing auth acceptance tests cover token expiry/single-use/session revocation and generic responses. Live Gmail authentication and inbox delivery require the user's private credentials and a real reset request; automated tests do not claim to verify that.
