"use client";

import { useEffect, useState } from "react";

type AgentResult = { agent: string; role: string; text: string };
type AuditReport = {
  summary: Record<string, number>;
  missing_columns?: { bank_sheet?: string[]; transactions_sheet?: string[] };
  findings?: { type: string; severity: string; bank_rows: number[]; bank_id?: string; message: string }[];
  notes?: string[];
};
type ApiResult = { results?: AgentResult[]; error?: string; report?: AuditReport; conversation_id?: string };

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [results, setResults] = useState<AgentResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [audit, setAudit] = useState<ApiResult | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then(response => response.json())
      .then(data => setAuthenticated(Boolean(data.authenticated)))
      .catch(() => setAuthenticated(false));
    const saved = window.localStorage.getItem("ai-team-conversation-id");
    if (saved) setConversationId(saved);
  }, []);

  async function login() {
    if (!ownerPassword.trim() || authBusy) return;
    setAuthBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: ownerPassword })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ورود ناموفق بود.");
      setAuthenticated(true); setOwnerPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "ورود ناموفق بود.");
    } finally { setAuthBusy(false); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false); setConversationId(""); setResults([]); setAudit(null);
    window.localStorage.removeItem("ai-team-conversation-id");
  }

  async function submit() {
    if (!prompt.trim() || busy || !authenticated) return;
    setBusy(true); setError(""); setResults([]);
    try {
      const response = await fetch("/api/roundtable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, conversation_id: conversationId || undefined })
      });
      const data = (await response.json()) as ApiResult;
      if (!response.ok) throw new Error(data.error || "در اجرای درخواست مشکلی پیش آمد.");
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
        window.localStorage.setItem("ai-team-conversation-id", data.conversation_id);
      }
      setResults(data.results || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای ناشناخته");
    } finally { setBusy(false); }
  }

  async function runBankAudit() {
    if (auditBusy || !authenticated) return;
    setAuditBusy(true); setError(""); setAudit(null);
    try {
      const response = await fetch("/api/bank-fee-audit", {
        method: "POST",
        cache: "no-store"
      });
      const data = (await response.json()) as ApiResult;
      if (!response.ok) throw new Error(data.error || "اجرای ممیزی بانکی ناموفق بود.");
      setAudit(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای ناشناخته");
    } finally { setAuditBusy(false); }
  }

  return (
    <main>
      <header>
        <div><h1>اتاق عملیات هوش مصنوعی</h1><div className="muted">SchoolFinanceApp · همکاری مدل‌های هوش مصنوعی</div></div>
        <span className="pill">فضای خصوصی مالک · فقط تحلیل</span>
      </header>
      <section className="panel">
        <h2>ورود مالک</h2>
        <p className="muted">این محیط خصوصی است و برای مدیران مدارس یا کاربران عادی سامانه در نظر گرفته نشده است.</p>
        {authenticated ? <div className="actions"><span className="muted">ورود مالک تأیید شده · نشست امن ۸ ساعته</span><button type="button" onClick={logout}>خروج امن</button></div> : <><input type="password" value={ownerPassword} onChange={e => setOwnerPassword(e.target.value)} placeholder="رمز خصوصی مالک تیم" autoComplete="current-password" /><button type="button" onClick={login} disabled={authBusy || !ownerPassword.trim()}>{authBusy ? "در حال ورود..." : "ورود مالک"}</button></>}
        <div className="actions"><span className="muted">{conversationId ? "ادامه گفت‌وگوی ذخیره‌شده" : "گفت‌وگوی جدید"}</span><button type="button" onClick={() => { setConversationId(""); setResults([]); setPrompt(""); window.localStorage.removeItem("ai-team-conversation-id"); }}>گفت‌وگوی جدید</button></div>
      </section>
      <section className="panel">
        <h2>اعضای تیم</h2>
        <div className="agents">
          <div className="agent"><b>مدل هماهنگ‌کننده</b><span className="muted">انتخاب از فهرست مدل‌های قابل تنظیم</span></div>
          <div className="agent"><b>بازبین مستقل</b><span className="muted">قابل انتخاب از هر ارائه‌دهنده</span></div>
          <div className="agent"><b>ممیز و کنترل کیفیت</b><span className="muted">قابل انتخاب از هر ارائه‌دهنده</span></div>
        </div>
      </section>
      <section className="panel">
        <h2>موضوع بررسی</h2>
        <p className="muted">مسئله را بنویس. با شناسه همین گفت‌وگو، حافظه تیم در سرور نگهداری می‌شود و بعد از راه‌اندازی مجدد هم باقی می‌ماند.</p>
        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="مثلاً: علت اختلاف در تطبیق کارمزدهای بانکی چیست؟" />
        <div className="actions"><span className="muted">هیچ داده‌ای در SchoolFinanceApp تغییر نمی‌کند.</span><button onClick={submit} disabled={busy || !prompt.trim() || !authenticated}>{busy ? "در حال گفت‌وگو..." : "شروع میزگرد"}</button></div>
        {error && <p className="error">{error}</p>}
      </section>
      <section className="panel">
        <h2>ممیزی کارمزدهای بانکی از Google Sheets</h2>
        <p className="muted">گزارش فقط‌خواندنی تعداد کارمزدها، موارد تکراری و وضعیت‌های متناقض؛ بدون تغییر اطلاعات مالی.</p>
        <div className="actions"><span className="muted">نیازمند اتصال امن شیت روی سرور</span><button onClick={runBankAudit} disabled={auditBusy || !authenticated}>{auditBusy ? "در حال خواندن و تحلیل..." : "اجرای بررسی کارمزدها"}</button></div>
      </section>
      {audit?.report && <section className="panel">
        <h2>خلاصه ممیزی</h2>
        <div className="agents">{Object.entries(audit.report.summary).map(([k,v]) => <div className="agent" key={k}><b>{v}</b><span className="muted">{k}</span></div>)}</div>
        {!!(audit.report.missing_columns?.bank_sheet?.length || audit.report.missing_columns?.transactions_sheet?.length) && <p className="error">ستون‌های شناسایی‌نشده: {JSON.stringify(audit.report.missing_columns)}</p>}
        <h3>موارد نیازمند بررسی ({audit.report.findings?.length || 0})</h3>
        {(audit.report.findings || []).map((x,i) => <div className="result" key={i}><b>{x.type} · ردیف بانکی {x.bank_rows.join(", ")}</b><p>{x.message}</p></div>)}
        {(audit.report.notes || []).map((x,i) => <p className="muted" key={i}>{x}</p>)}
      </section>}
      {audit?.results?.map((r,i) => <section className="panel" key={i}><h3>{r.agent} <span className="muted">— {r.role}</span></h3><div className="result">{r.text}</div></section>)}
      {results.map((r, i) => <section className="panel" key={i}><h3>{r.agent} <span className="muted">— {r.role}</span></h3><div className="result">{r.text}</div></section>)}
      <div className="notice">حفاظت اطلاعات: این نسخه فقط برای تحلیل طراحی شده است. هیچ عامل هوشمندی مجاز به حذف تراکنش، تغییر مبلغ، تغییر وضعیت تطبیق یا نوشتن در Google Sheets نیست. کلیدهای API فقط در متغیرهای محیطی سرور نگهداری می‌شوند.</div>
    </main>
  );
}
