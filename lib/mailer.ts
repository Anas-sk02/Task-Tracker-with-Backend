import nodemailer from "nodemailer";
import { randomInt, randomUUID } from "crypto";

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

function formatFromAddress(defaultUserEmail: string): string {
  const configured = process.env.SMTP_FROM?.trim();
  if (configured && configured.length > 0) return configured;
  return `Task Manager <${defaultUserEmail}>`;
}

export async function sendVerificationOtp(params: {
  to: string;
  otp: string;
}): Promise<void> {
  const host = getRequiredEnv("SMTP_HOST");
  const port = Number(getRequiredEnv("SMTP_PORT"));
  const user = getRequiredEnv("SMTP_USER");
  const pass = getRequiredEnv("SMTP_PASS");
  const from = formatFromAddress(user);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const subject = "Verify Your Email - Task Manager";
  const text = [
    "Task Manager - Email Verification",
    "",
    `Your one-time verification code is: ${params.otp}`,
    "This code will expire in 5 minutes.",
    "",
    "If you did not request this code, you can safely ignore this email.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>Verify Your Email</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      Your Task Manager verification code is ${params.otp}. It expires in 5 minutes.
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#10b981,#0ea5e9);padding:20px 24px;color:#ffffff;">
                <h1 style="margin:0;font-size:20px;line-height:1.3;">Task Manager</h1>
                <p style="margin:6px 0 0 0;font-size:14px;opacity:.95;">Email Verification</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;">Use the OTP below to verify your email address.</p>
                <div style="margin:18px 0 20px 0;padding:14px 16px;border:1px dashed #9ca3af;border-radius:10px;background:#f9fafb;text-align:center;">
                  <span style="display:inline-block;font-size:30px;letter-spacing:6px;font-weight:700;color:#111827;">${params.otp}</span>
                </div>
                <p style="margin:0 0 6px 0;font-size:14px;color:#374151;">This code will expire in <strong>5 minutes</strong>.</p>
                <p style="margin:0;font-size:14px;color:#6b7280;">If you didn't request this, you can safely ignore this email.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;border-top:1px solid #e5e7eb;background:#f9fafb;">
                <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;">
                  This is an automated transactional email from Task Manager.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  await transporter.sendMail({
    from,
    to: params.to,
    subject,
    text,
    html,
    headers: {
      "X-Entity-Ref-ID": randomUUID(),
      "X-Auto-Response-Suppress": "All",
      "X-Priority": "3",
    },
  });
}
