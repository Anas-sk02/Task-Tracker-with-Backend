import nodemailer from "nodemailer";
import { randomInt } from "crypto";

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

export function createOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

export async function sendVerificationOtp(params: {
  to: string;
  otp: string;
}): Promise<void> {
  const host = getRequiredEnv("SMTP_HOST");
  const port = Number(getRequiredEnv("SMTP_PORT"));
  const user = getRequiredEnv("SMTP_USER");
  const pass = getRequiredEnv("SMTP_PASS");
  const from = process.env.SMTP_FROM || user;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: params.to,
    subject: "Email Verification",
    text: `Your OTP is ${params.otp}. It will expire in 5 minutes.`,
    html: `<p>Your OTP is <strong>${params.otp}</strong>. It will expire in 5 minutes.</p>`,
  });
}
