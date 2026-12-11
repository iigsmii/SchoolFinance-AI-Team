# LangGraph agent service

Python service for the SchoolFinance AI Team. The graph currently runs a bounded review workflow:
ChatGPT coordinator → Claude code reviewer → Gemini independent auditor → ChatGPT synthesis.

## Run locally
1. Use Python 3.11+.
2. Create a virtual environment and install `pip install -r requirements.txt`.
3. Copy `.env.example` to `.env` and set provider credentials.
4. Export the variables (or load them with your deployment secret manager).
5. Run `uvicorn app.main:app --host 127.0.0.1 --port 8000`.

Health: `GET /health`; review: `POST /review` with `{"prompt":"..." }`.

## Safety and production notes
- This service has no tools for GitHub writes, Google Sheets writes, bank reconciliation, or transaction deletion.
- All outputs are advisory. Human approval is required before any future code change or external action.
- Set `TEAM_ACCESS_PASSWORD` before exposing the service publicly and use HTTPS.
- The graph is currently stateless per request; add a durable checkpointer (e.g. PostgreSQL) before promising persistent conversation memory or resumable approvals.
- Provider model names are environment overrides; verify availability and account access before deployment.
