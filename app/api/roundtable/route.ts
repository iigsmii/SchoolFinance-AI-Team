import { NextRequest, NextResponse } from "next/server";
import { isOwnerAuthenticated } from "@/lib/owner-auth";
import { z } from "zod";

export const runtime = "nodejs";
const Input = z.object({
  prompt: z.string().trim().min(5).max(12000),
  conversation_id: z.string().min(8).max(80).optional(),
});

export async function POST(request: NextRequest) {
  if (!process.env.AI_TEAM_OWNER_PASSWORD || !process.env.AI_TEAM_SESSION_SECRET) {
    return NextResponse.json({ error: "احراز هویت مالک روی سرور پیکربندی نشده است." }, { status: 503 });
  }
  if (!isOwnerAuthenticated(request)) {
    return NextResponse.json({ error: "نشست مالک معتبر نیست؛ دوباره وارد شوید." }, { status: 401 });
  }

  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "متن مسئله یا شناسه گفت‌وگو معتبر نیست." }, { status: 400 });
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
    const upstream = await fetch(`${serviceUrl.replace(/\/$/, "")}/review`, {
      method: "POST",
      headers,
      body: JSON.stringify({ prompt: parsed.data.prompt, conversation_id: parsed.data.conversation_id }),
      cache: "no-store",
      signal: AbortSignal.timeout(180000),
    });
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: "ارتباط با سرویس تیم هوش مصنوعی برقرار نشد." }, { status: 502 });
  }
}
