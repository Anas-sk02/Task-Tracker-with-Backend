import { compare } from "bcrypt";
import { NextResponse } from "next/server";
import {
  authCookieOptions,
  AUTH_COOKIE_NAME,
  signAuthToken,
} from "@/lib/auth";
import prisma from "@/lib/prisma";
import { verifyOtpSchema } from "@/lib/validations";

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = verifyOtpSchema.safeParse(json);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Validation failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const emailNorm = parsed.data.email.toLowerCase();
  const { otp } = parsed.data;

  const pending = await prisma.pendingSignup.findUnique({
    where: { email: emailNorm },
  });
  if (!pending) {
    return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 400 });
  }

  if (pending.otpExpiresAt.getTime() < Date.now()) {
    await prisma.pendingSignup.delete({ where: { email: emailNorm } });
    return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 400 });
  }

  const validOtp = await compare(otp, pending.otpHash);
  if (!validOtp) {
    return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (existing) {
    await prisma.pendingSignup.delete({ where: { email: emailNorm } });
    return NextResponse.json({ error: "User already exists" }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: {
      name: pending.name,
      email: pending.email,
      password: pending.passwordHash,
    },
  });

  await prisma.pendingSignup.delete({ where: { email: emailNorm } });

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    name: user.name,
  });

  const res = NextResponse.json({
    message: "Email verified successfully",
    user: { id: user.id, name: user.name, email: user.email },
  });
  res.cookies.set(AUTH_COOKIE_NAME, token, authCookieOptions());
  return res;
}
