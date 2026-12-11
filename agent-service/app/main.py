import os
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .graph import build_graph
from .bank_fee_audit import audit_rows, fetch_sheet_values

app = FastAPI(title="SchoolFinance AI Team", version="0.3.0")
_graph = None


class ReviewRequest(BaseModel):
    prompt: str = Field(min_length=5, max_length=12000)


def require_auth(authorization: str | None):
    expected = os.getenv("TEAM_ACCESS_PASSWORD")
    if not expected:
        raise HTTPException(status_code=503, detail="Service authentication is not configured")
    if authorization != f"Bearer {expected}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def agent_graph():
    global _graph
    if _graph is None:
        _graph = build_graph()
    return _graph


@app.get("/health")
def health():
    return {"ok": True, "service": "langgraph-agent-runtime", "version": "0.3.0"}


@app.post("/review")
def review(body: ReviewRequest, authorization: str | None = Header(default=None)):
    require_auth(authorization)
    required = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise HTTPException(status_code=503, detail={"message": "Provider credentials are not configured", "missing": missing})
    try:
        result = agent_graph().invoke({"prompt": body.prompt})
        return {
            "engine": "LangGraph",
            "results": [
                {"agent": "ChatGPT", "role": "معمار و هماهنگ‌کننده", "text": result.get("chatgpt_review", "")},
                {"agent": "Claude", "role": "بازبین کد", "text": result.get("claude_review", "")},
                {"agent": "Gemini", "role": "بازرس مستقل و کنترل کیفیت", "text": result.get("gemini_review", "")},
                {"agent": "جمع‌بندی تیم", "role": "گزارش نهایی", "text": result.get("final_report", "")},
            ],
            "approval_required_for_changes": True,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Agent workflow failed; inspect protected server logs.") from exc


@app.post("/bank-fee-audit")
def bank_fee_audit(authorization: str | None = Header(default=None)):
    """Read configured Google Sheets ranges and produce a non-mutating diagnostic report."""
    require_auth(authorization)
    try:
        bank_values, transaction_values = fetch_sheet_values()
        report = audit_rows(bank_values, transaction_values)
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Google Sheets read-only connection is not ready or the configured ranges could not be read.") from exc

    prompt = (
        "این گزارش فقط‌خواندنی Google Sheets است. "
        "آن را با سه نقش مستقل بررسی کن: علت‌های محتمل، محدودیت ستون‌ها، تناقض وضعیت‌ها، "
        "تکراری‌های قابل اثبات در برابر موارد صرفاً مشکوک، و تست‌های لازم. "
        "اعداد summary را تغییر نده و از روی داده‌های ناقص نتیجه قطعی نساز. "
        "هیچ دستور حذف، اصلاح، تطبیق یا نوشتن در شیت صادر نکن.\n\n"
        + __import__("json").dumps(report, ensure_ascii=False, default=str)
    )
    try:
        team = agent_graph().invoke({"prompt": prompt})
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Read-only sheet audit completed, but the AI review workflow failed.") from exc

    return {
        "engine": "LangGraph + read-only Google Sheets",
        "report": report,
        "results": [
            {"agent": "ChatGPT", "role": "تحلیلگر و هماهنگ‌کننده", "text": team.get("chatgpt_review", "")},
            {"agent": "Claude", "role": "بازبین منطق و شناسه‌ها", "text": team.get("claude_review", "")},
            {"agent": "Gemini", "role": "ممیز مستقل", "text": team.get("gemini_review", "")},
            {"agent": "جمع‌بندی تیم", "role": "نتیجه و گام‌های بعدی", "text": team.get("final_report", "")},
        ],
        "approval_required_for_changes": True,
    }
