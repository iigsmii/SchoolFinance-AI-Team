import { NextRequest, NextResponse } from "next/server";
import { isOwnerAuthenticated } from "@/lib/owner-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!process.env.AI_TEAM_OWNER_PASSWORD || !process.env.AI_TEAM_SESSION_SECRET) {
    return NextResponse.json({ error: "احراز هویت مالک روی سرور پیکربندی نشده است." }, { status: 503 });
  }
  if (!isOwnerAuthenticated(request)) {
    return NextResponse.json({ error: "نشست مالک معتبر نیست؛ دوباره وارد شوید." }, { status: 401 });
  }

  const serviceUrl = process.env.AGENT_SERVICE_URL;
  if (!serviceUrl) {
    return NextResponse.json({ error: "سرویس LangGraph هنوز روی سرور مستقر و پیکربندی نشده است." }, { status: 503 });
  }
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (!process.env.AGENT_SERVICE_TOKEN) {
      return NextResponse.json({ error: "توکن داخلی سرویس روی سرور پیکربندی نشده است." }, { status: 503 });
    }
    headers.Authorization = `Bearer ${process.env.AGENT_SERVICE_TOKEN}`;
    const upstream = await fetch(`${serviceUrl.replace(/\/$/, "")}/bank-fee-audit`, {
      method: "POST", headers, body: "{}", cache: "no-store", signal: AbortSignal.timeout(240000)
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: "ارتباط با سرویس بررسی کارمزدهای بانکی برقرار نشد." }, { status: 502 });
  }
}
