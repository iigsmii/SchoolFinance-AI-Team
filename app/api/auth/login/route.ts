import { NextResponse } from "next/server";
import { z } from "zod";
import { ownerPasswordMatches, setOwnerSession } from "@/lib/owner-auth";

export const runtime = "nodejs";
const Input = z.object({ password: z.string().min(1).max(512) });

export async function POST(request: Request) {
  const expected = process.env.AI_TEAM_OWNER_PASSWORD;
  const secret = process.env.AI_TEAM_SESSION_SECRET;
  if (!expected || !secret || secret.length < 32) {
    return NextResponse.json({ error: "تنظیمات امن ورود مالک کامل نیست." }, { status: 503 });
  }
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ownerPasswordMatches(parsed.data.password, expected)) {
    return NextResponse.json({ error: "رمز مالک صحیح نیست." }, { status: 401 });
  }
  return setOwnerSession(NextResponse.json({ authenticated: true }));
}
