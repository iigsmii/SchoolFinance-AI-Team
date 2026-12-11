import os
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .graph import build_graph

app = FastAPI(title="SchoolFinance AI Team", version="0.2.0")
_graph = None


class ReviewRequest(BaseModel):
    prompt: str = Field(min_length=5, max_length=12000)


@app.get("/health")
def health():
    return {"ok": True, "service": "langgraph-agent-runtime"}


@app.post("/review")
def review(body: ReviewRequest, authorization: str | None = Header(default=None)):
    expected = os.getenv("TEAM_ACCESS_PASSWORD")
    if not expected:
        raise HTTPException(status_code=503, detail="Service authentication is not configured")
    if authorization != f"Bearer {expected}":
        raise HTTPException(status_code=401, detail="Unauthorized")
    required = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise HTTPException(status_code=503, detail={"message": "Provider credentials are not configured", "missing": missing})
    global _graph
    try:
        if _graph is None:
            _graph = build_graph()
        result = _graph.invoke({"prompt": body.prompt})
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
        # Do not expose provider exception details or secrets to clients.
        raise HTTPException(status_code=502, detail="Agent workflow failed; inspect protected server logs.") from exc
