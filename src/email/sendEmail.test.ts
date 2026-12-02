import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { sendEmail } from "./sendEmail";

const mocks = vi.hoisted(() => ({
  sendMail: vi.fn(),
  createTransport: vi.fn(),
}));
vi.mock("nodemailer", () => ({
  default: { createTransport: mocks.createTransport },
}));

const email = {
  to: "cliente@example.com",
  subject: "Asunto",
  html: "<p>Hola</p>",
  text: "Hola",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createTransport.mockReturnValue({ sendMail: mocks.sendMail });
  vi.stubEnv("SMTP_HOST", "smtp.example.com");
  vi.stubEnv("SMTP_PORT", "465");
  vi.stubEnv("SMTP_USER", "resend");
  vi.stubEnv("SMTP_PASS", "secret");
  vi.stubEnv("EMAIL_FROM", "Distribuidora Lionel <avisos@example.com>");
});

afterEach(() => vi.unstubAllEnvs());

test("sends the message from the configured sender over the configured server", async () => {
  await sendEmail(email);

  expect(mocks.createTransport).toHaveBeenCalledWith(
    expect.objectContaining({
      host: "smtp.example.com",
      port: 465,
      secure: true,
      auth: { user: "resend", pass: "secret" },
    }),
  );
  expect(mocks.sendMail).toHaveBeenCalledWith({
    from: "Distribuidora Lionel <avisos@example.com>",
    ...email,
  });
});

test("passes the attachments on", async () => {
  const attachments = [{ filename: "nota.pdf", content: Buffer.from("%PDF-") }];

  await sendEmail({ ...email, attachments });

  expect(mocks.sendMail).toHaveBeenCalledWith(
    expect.objectContaining({ attachments }),
  );
});

test("an empty user means no auth and no implicit TLS (the local server)", async () => {
  vi.stubEnv("SMTP_PORT", "54325");
  vi.stubEnv("SMTP_USER", "");

  await sendEmail(email);

  expect(mocks.createTransport).toHaveBeenCalledWith(
    expect.objectContaining({ port: 54325, secure: false, auth: undefined }),
  );
});

test("a send failure rejects so the caller can decide what to do", async () => {
  mocks.sendMail.mockRejectedValue(new Error("connection refused"));

  await expect(sendEmail(email)).rejects.toThrow("connection refused");
});
