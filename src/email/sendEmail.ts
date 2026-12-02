import nodemailer from "nodemailer";

export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer }[];
};

// Short timeouts: the admin panel waits for this call, so an unreachable server must fail fast.
const TIMEOUT_MS = 10_000;

// Same code in every environment: only the SMTP_* variables change (Mailpit locally, Resend in production).
export async function sendEmail({
  to,
  subject,
  html,
  text,
  replyTo,
  attachments,
}: Email) {
  const port = Number(process.env.SMTP_PORT);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // Port 465 speaks TLS from the first byte; other ports upgrade with STARTTLS when offered.
    secure: port === 465,
    // The local server has no credentials, so an empty user means no auth.
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });

  await transport.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    replyTo,
    subject,
    html,
    text,
    attachments,
  });
}
