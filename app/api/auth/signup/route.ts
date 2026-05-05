import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { createOtpCode, sendVerificationOtp } from "@/lib/mailer";
import prisma from "@/lib/prisma";
import { signupBodySchema } from "@/lib/validations";
import { hash } from "bcrypt";

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = signupBodySchema.safeParse(json);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Validation failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const { name, email, password } = parsed.data;
  const emailNorm = email.toLowerCase();

  try {
    const existing = await prisma.user.findUnique({
      where: { email: emailNorm },
    });
    if (existing) {
      return NextResponse.json({ error: "User already exists" }, { status: 409 });
    }

    const otp = createOtpCode();
    const [passwordHash, otpHash] = await Promise.all([
      hashPassword(password),
      hash(otp, 10),
    ]);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.pendingSignup.upsert({
      where: { email: emailNorm },
      create: {
        name,
        email: emailNorm,
        passwordHash,
        otpHash,
        otpExpiresAt: expiresAt,
      },
      update: {
        name,
        passwordHash,
        otpHash,
        otpExpiresAt: expiresAt,
        otpSentAt: new Date(),
      },
    });

    await sendVerificationOtp({ to: emailNorm, otp });

    return NextResponse.json({
      message: "OTP sent successfully",
      email: emailNorm,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Could not send OTP. Please try again." },
      { status: 500 },
    );
  }
}
