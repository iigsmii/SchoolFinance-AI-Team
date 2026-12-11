import json
import os
import sqlite3
import threading
import uuid

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .graph import build_graph, configured_roster
from .bank_fee_audit import audit_rows, fetch_sheet_values

app = FastAPI(title="SchoolFinance AI Team", version="0.4.0")
_graph = None
_db_connection = None
_graph_lock = threading.Lock()
_invoke_lock = threading.Lock()


class ReviewRequest(BaseModel):
    prompt: str = Field(min_length=5, max_length=12000)
    conversation_id: str | None = Field(default=None, min_length=8, max_length=80)


def require_auth(authorization: str | None):
    expected = os.getenv("TEAM_ACCESS_PASSWORD")
    if not expected:
        raise HTTPException(status_code=503, detail="Service authentication is not configured")
    if authorization != f"Bearer {expected}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def agent_graph():
    global _graph, _db_connection
    if _graph is None:
        with _graph_lock:
            if _graph is None:
                os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")
                from langgraph.checkpoint.sqlite import SqliteSaver
                db_path = os.getenv("PERSISTENCE_DB_PATH", "/data/checkpoints.sqlite")
                os.makedirs(os.path.dirname(db_path) or ".", exist_ok=True)
                _db_connection = sqlite3.connect(db_path, check_same_thread=False, timeout=30)
                checkpointer = SqliteSaver(_db_connection)
                checkpointer.setup()
                _graph = build_graph(checkpointer=checkpointer)
    return _graph


@app.get("/health")
def health():
    try:
        roster = configured_roster()
        return {
            "ok": True, "service": "langgraph-agent-runtime", "version": "0.4.0",
            "configured_models": roster, "ready_roles": sum(1 for item in roster if item["credential_ready"]), "persistent_checkpointing": True,
        }
    except Exception:
        return {
            "ok": True, "service": "langgraph-agent-runtime", "version": "0.4.0",
            "configured_models": [], "persistent_checkpointing": True,
        }


@app.post("/review")
def review(body: ReviewRequest, authorization: str | None = Header(default=None)):
    require_auth(authorization)
    thread_id = body.conversation_id or str(uuid.uuid4())
    try:
        with _invoke_lock:
            result = agent_graph().invoke(
                {"prompt": body.prompt},
                config={"configurable": {"thread_id": thread_id}},
            )
        roster = configured_roster()
        labels = {entry["role"]: entry["id"] for entry in roster}
        return {
            "engine": "LangGraph",
            "conversation_id": thread_id,
            "results": [
                {"agent": labels.get("coordinator", "هماهنگ‌کننده"), "role": "معمار و هماهنگ‌کننده", "text": result.get("chatgpt_review", "")},
                {"agent": labels.get("reviewer", "بازبین"), "role": "بازبین کد", "text": result.get("claude_review", "")},
                {"agent": labels.get("auditor", "ممیز"), "role": "بازرس مستقل و کنترل کیفیت", "text": result.get("gemini_review", "")},
                {"agent": labels.get("synthesizer", "جمع‌بندی تیم"), "role": "گزارش نهایی", "text": result.get("final_report", "")},
            ],
            "approval_required_for_changes": True,
        }
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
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
        + json.dumps(report, ensure_ascii=False, default=str)
    )
    try:
        with _invoke_lock:
            team = agent_graph().invoke(
                {"prompt": prompt},
                config={"configurable": {"thread_id": str(uuid.uuid4())}},
            )
        roster = configured_roster()
        labels = {entry["role"]: entry["id"] for entry in roster}
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Read-only sheet audit completed, but the AI review workflow failed.") from exc

    return {
        "engine": "LangGraph + read-only Google Sheets",
        "report": report,
        "results": [
            {"agent": labels.get("coordinator", "هماهنگ‌کننده"), "role": "تحلیلگر و هماهنگ‌کننده", "text": team.get("chatgpt_review", "")},
            {"agent": labels.get("reviewer", "بازبین"), "role": "بازبین منطق و شناسه‌ها", "text": team.get("claude_review", "")},
            {"agent": labels.get("auditor", "ممیز"), "role": "ممیز مستقل", "text": team.get("gemini_review", "")},
            {"agent": labels.get("synthesizer", "جمع‌بندی تیم"), "role": "نتیجه و گام‌های بعدی", "text": team.get("final_report", "")},
        ],
        "approval_required_for_changes": True,
    }
