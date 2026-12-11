"use client";

import { useState } from "react";

type AgentResult = { agent: string; role: string; text: string };
type ApiResult = { results?: AgentResult[]; error?: string };

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [results, setResults] = useState<AgentResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError(""); setResults([]);
    try {
      const response = await fetch("/api/roundtable", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt })
      });
      const data = (await response.json()) as ApiResult;
      if (!response.ok) throw new Error(data.error || "در اجرای درخواست مشکلی پیش آمد.");
      setResults(data.results || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای ناشناخته");
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header>
        <div><h1>اتاق عملیات هوش مصنوعی</h1><div className="muted">SchoolFinanceApp · همکاری سه مدل در یک میزگرد</div></div>
        <span className="pill">نسخه اولیه · فقط تحلیل</span>
      </header>
      <section className="panel">
        <h2>اعضای تیم</h2>
        <div className="agents">
          <div className="agent"><b>ChatGPT</b><span className="muted">هماهنگ‌کننده و جمع‌بندی</span></div>
          <div className="agent"><b>Claude</b><span className="muted">تحلیل کد و علت ریشه‌ای</span></div>
          <div className="agent"><b>Gemini</b><span className="muted">بازبینی مستقل و نقد</span></div>
        </div>
      </section>
      <section className="panel">
        <h2>موضوع بررسی</h2>
        <p className="muted">مسئله را بنویس. پس از تنظیم کلیدهای API روی سرور، پاسخ هر سه مدل در همین صفحه نمایش داده می‌شود.</p>
        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="مثلاً: چرا بعضی کارمزدهای بانکی هم در انتظار تطبیق هستند و هم روی تراکنش تطبیق‌خورده نمایش داده می‌شوند؟" />
        <div className="actions"><span className="muted">هیچ داده‌ای در SchoolFinanceApp تغییر نمی‌کند.</span><button onClick={submit} disabled={busy || !prompt.trim()}>{busy ? "در حال گفت‌وگو..." : "شروع میزگرد"}</button></div>
        {error && <p className="error">{error}</p>}
      </section>
      {results.map((r, i) => <section className="panel" key={i}><h3>{r.agent} <span className="muted">— {r.role}</span></h3><div className="result">{r.text}</div></section>)}
      <div className="notice">حفاظت اطلاعات: این نسخه فقط برای تحلیل طراحی شده است. هیچ عامل هوشمندی مجاز به حذف تراکنش، تغییر مبلغ، تغییر وضعیت تطبیق یا نوشتن در Google Sheets نیست. کلیدهای API باید فقط در متغیرهای محیطی سرور نگهداری شوند.</div>
    </main>
  );
}