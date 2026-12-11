import { NextResponse } from "next/server";
import { clearOwnerSession } from "@/lib/owner-auth";

export const runtime = "nodejs";
export async function POST() {
  return clearOwnerSession(NextResponse.json({ authenticated: false }));
}
