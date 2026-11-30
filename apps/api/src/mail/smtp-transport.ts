import nodemailer from "nodemailer";

export function createSmtpTransport() {
  const host = process.env.SMTP_HOST ?? "127.0.0.1";
  const port = Number(process.env.SMTP_PORT ?? 1025);
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  if (Boolean(user) !== Boolean(password)) throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together.");
  const localHost = ["localhost", "127.0.0.1", "::1", "mailpit"].includes(host.toLowerCase());
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: !localHost && port !== 465,
    ...(user && password ? { auth: { user, pass: password } } : {}),
    connectionTimeout: 2500,
    greetingTimeout: 2500,
    socketTimeout: 5000
  });
}
