import { NextResponse } from "next/server";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";

export const runtime = "nodejs";
const Input = z.object({ prompt: z.string().trim().min(5).max(12000) });

export async function POST(request: Request) {
  const accessPassword = process.env.TEAM_ACCESS_PASSWORD;
  if (!accessPassword || request.headers.get("x-team-password") !== accessPassword) {
    return NextResponse.json({ error: "رمز دسترسی پنل نادرست است یا هنوز در تنظیمات امن سرور تعیین نشده است." }, { status: 401 });
  }
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "متن مسئله باید بین ۵ تا ۱۲۰۰۰ نویسه باشد." }, { status: 400 });

  const missing = [
    !process.env.OPENAI_API_KEY && "OPENAI_API_KEY",
    !process.env.ANTHROPIC_API_KEY && "ANTHROPIC_API_KEY",
    !process.env.GEMINI_API_KEY && "GEMINI_API_KEY"
  ].filter(Boolean);
  if (missing.length) {
    return NextResponse.json({ error: "اتصال مدل‌ها هنوز فعال نشده است. کلیدهای زیر باید در محیط امن سرور تنظیم شوند: " + missing.join("، ") }, { status: 503 });
  }

  const prompt = parsed.data.prompt;
  const system = "تو عضو یک تیم بررسی نرم‌افزار مالی هستی. فقط تحلیل و پیشنهاد بده. هرگز ادعا نکن داده یا مخزن را دیده‌ای مگر واقعاً در ورودی آمده باشد. فرضیه را از واقعیت جدا کن، شواهد لازم و تست بازتولید را مشخص کن. هیچ تغییر یا حذف داده مالی را پیشنهاد اجرای مستقیم نده. پاسخ را فارسی و دقیق بنویس.";
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const google = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

    const [o, a, g] = await Promise.all([
      openai.responses.create({
        model: process.env.OPENAI_MODEL || "gpt-4.1",
        input: [{ role: "system", content: system }, { role: "user", content: prompt }]
      }),
      anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
        max_tokens: 1800,
        system,
        messages: [{ role: "user", content: prompt }]
      }),
      google.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-2.5-pro", systemInstruction: system })
        .generateContent(prompt)
    ]);

    const openText = o.output_text || "پاسخی دریافت نشد.";
    const claudeText = a.content.filter(x => x.type === "text").map(x => x.text).join("\n");
    const geminiText = g.response.text();
    const critiquePrompt = "سه تحلیل زیر را با هم مقایسه کن. تناقض‌ها، فرض‌های بدون شاهد، نقاط توافق و برنامه بررسی مرحله‌ای را مشخص کن. اگر شواهد کافی نیست صریحاً بگو. هیچ اقدام مخرب یا تغییر داده مالی مجاز نیست.\n\nمسئله: " + prompt + "\n\nChatGPT:\n" + openText + "\n\nClaude:\n" + claudeText + "\n\nGemini:\n" + geminiText;
    const final = await openai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1",
      input: [{ role: "system", content: system + " تو هماهنگ‌کننده نهایی هستی و باید نقد منصفانه و مبتنی بر شواهد ارائه کنی." }, { role: "user", content: critiquePrompt }]
    });

    return NextResponse.json({ results: [
      { agent: "ChatGPT", role: "تحلیل اولیه", text: openText },
      { agent: "Claude", role: "تحلیل کد", text: claudeText },
      { agent: "Gemini", role: "بازبینی مستقل", text: geminiText },
      { agent: "ChatGPT", role: "جمع‌بندی پس از مطالعه پاسخ دیگران", text: final.output_text || "جمع‌بندی دریافت نشد." }
    ] });
  } catch (error) {
    console.error("roundtable provider error", error);
    return NextResponse.json({ error: "ارتباط با یکی از سرویس‌های هوش مصنوعی ناموفق بود. گزارش فنی فقط در لاگ امن سرور ثبت شده است." }, { status: 502 });
  }
}