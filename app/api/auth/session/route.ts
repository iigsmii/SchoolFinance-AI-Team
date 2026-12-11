import { NextRequest, NextResponse } from "next/server";
import { isOwnerAuthenticated } from "@/lib/owner-auth";

export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return NextResponse.json(
    { authenticated: isOwnerAuthenticated(request) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
