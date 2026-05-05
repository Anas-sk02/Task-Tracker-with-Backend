import { compare, hash } from "bcrypt";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export const AUTH_COOKIE_NAME = "auth-token";

const SALT_ROUNDS = 12;

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hashed: string,
): Promise<boolean> {
  return compare(plain, hashed);
}

export function signAuthToken(payload: {
  sub: number;
  email: string;
  name: string;
}): string {
  return jwt.sign(
    { sub: payload.sub, email: payload.email, name: payload.name },
    getJwtSecret(),
    { expiresIn: "7d" },
  );
}

export type Session = { userId: number; email: string; name: string };

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload & {
      sub: number | string;
      email: string;
      name: string;
    };
    const raw = decoded.sub;
    const userId = typeof raw === "string" ? Number(raw) : raw;
    if (!userId || Number.isNaN(userId)) return null;
    return {
      userId,
      email: String(decoded.email),
      name: String(decoded.name),
    };
  } catch {
    return null;
  }
}

export function authCookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  maxAge: number;
  path: string;
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  };
}
