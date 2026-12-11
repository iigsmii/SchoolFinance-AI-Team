interface Env {
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  TELEGRAM_OWNER_ID: string;
  AGENT_SERVICE_URL: string;
  AGENT_SERVICE_TOKEN: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: { id: number };
    text?: string;
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "schoolfinance-ai-telegram", mode: "webhook" });
    }
    if (request.method !== "POST" || url.pathname !== "/telegram/webhook") {
      return json({ error: "Not found" }, 404);
    }

    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || !env.TELEGRAM_OWNER_ID) {
      return json({ error: "Telegram secrets are not configured" }, 503);
    }
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TELEGRAM_WEBHOOK_SECRET) {
      return json({ error: "Unauthorized" }, 401);
    }

    let update: TelegramUpdate;
    try {
      update = await request.json() as TelegramUpdate;
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    const message = update.message;
    if (!message || message.chat.type !== "private" || !message.from || !message.text) {
      return json({ ok: true });
    }
    // Fail closed: only the configured Telegram account in a private chat is allowed.
    if (String(message.from.id) !== env.TELEGRAM_OWNER_ID ||
        String(message.chat.id) !== env.TELEGRAM_OWNER_ID) {
      return json({ ok: true });
    }

    ctx.waitUntil(processMessage(message.text.trim(), String(message.chat.id), env));
    return json({ ok: true });
  },
};

async function processMessage(text: string, chatId: string, env: Env): Promise<void> {
  if (!text) return;
  if (text === "/start" || text === "/help") {
    await sendTelegram(env, chatId,
      "اتاق عملیات هوش مصنوعی آماده است.\n\n" +
      "پیام متنی بفرست تا تیم آن را بررسی کند.\n" +
      "/audit — ممیزی فقط‌خواندنی کارمزدهای بانکی (پس از اتصال امن Google Sheets)\n\n" +
      "دسترسی فقط برای مالک فعال است؛ ربات در گروه‌ها پاسخ نمی‌دهد.");
    return;
  }

  const audit = text === "/audit";
  const prompt = audit ? undefined : text;
  if (!env.AGENT_SERVICE_URL || !env.AGENT_SERVICE_TOKEN) {
    await sendTelegram(env, chatId,
      "ربات متصل شد، اما سرویس LangGraph هنوز تنظیم نشده است. ابتدا AGENT_SERVICE_URL و AGENT_SERVICE_TOKEN را در Secrets این Worker و سرویس را روی میزبان امن راه‌اندازی کن.");
    return;
  }

  try {
    const endpoint = env.AGENT_SERVICE_URL.replace(/\/$/, "") +
      (audit ? "/bank-fee-audit" : "/review");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.AGENT_SERVICE_TOKEN}`,
      },
      body: audit ? "{}" : JSON.stringify({ prompt, conversation_id: `telegram-owner-${chatId}` }),
    });
    if (!response.ok) {
      await sendTelegram(env, chatId,
        response.status === 503
          ? "سرویس هوش مصنوعی هنوز آماده نیست؛ تنظیمات مدل‌ها یا اتصال Google Sheets را بررسی کن."
          : "در اجرای بررسی خطا رخ داد. گزارش خطای فنی را در لاگ امن سرور ببین.");
      return;
    }
    const result = await response.json() as {
      results?: Array<{ role?: string; agent?: string; text?: string }>;
      report?: { summary?: unknown };
    };
    const sections = (result.results || [])
      .filter(item => item.text)
      .map(item => `【${item.role || item.agent || "گزارش"}】\n${item.text}`);
    const output = sections.join("\n\n") || "پاسخی از تیم دریافت نشد.";
    await sendTelegram(env, chatId, output);
  } catch {
    await sendTelegram(env, chatId,
      "ارتباط با سرویس هوش مصنوعی برقرار نشد. وضعیت سرور و آدرس AGENT_SERVICE_URL را بررسی کن.");
  }
}

async function sendTelegram(env: Env, chatId: string, text: string): Promise<void> {
  const chunks = splitMessage(text, 3900);
  for (const chunk of chunks) {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: chunk, disable_web_page_preview: true }),
    });
    if (!response.ok) throw new Error("Telegram sendMessage failed");
  }
}

function splitMessage(value: string, limit: number): string[] {
  const chunks: string[] = [];
  let remaining = value;
  while (remaining.length > limit) {
    let cut = remaining.lastIndexOf("\n", limit);
    if (cut < Math.floor(limit * 0.6)) cut = limit;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}
