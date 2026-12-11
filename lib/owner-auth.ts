import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const OWNER_COOKIE = "ai_team_owner_session";
const SESSION_SECONDS = 8 * 60 * 60;

function signature(expiresAt: string, secret: string): string {
  return createHmac("sha256", secret).update(`owner:${expiresAt}`).digest("hex");
}

export function isOwnerAuthenticated(request: NextRequest): boolean {
  const secret = process.env.AI_TEAM_SESSION_SECRET;
  if (!secret || secret.length < 32) return false;
  const token = request.cookies.get(OWNER_COOKIE)?.value || "";
  const [expiresAt, suppliedSignature, extra] = token.split(".");
  if (!expiresAt || !suppliedSignature || extra !== undefined) return false;
  const expiry = Number(expiresAt);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expiry) || expiry <= now || expiry > now + SESSION_SECONDS + 60) return false;
  const expected = Buffer.from(signature(expiresAt, secret), "hex");
  const supplied = Buffer.from(suppliedSignature, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function setOwnerSession(response: NextResponse): NextResponse {
  const secret = process.env.AI_TEAM_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("AI_TEAM_SESSION_SECRET must contain at least 32 characters");
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  response.cookies.set(OWNER_COOKIE, `${expiresAt}.${signature(expiresAt, secret)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: SESSION_SECONDS,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function clearOwnerSession(response: NextResponse): NextResponse {
  response.cookies.set(OWNER_COOKIE, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function ownerPasswordMatches(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
