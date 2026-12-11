# LangGraph agent service

Python service for the SchoolFinance AI Team. The graph currently runs a bounded review workflow:
ChatGPT coordinator → Claude code reviewer → Gemini independent auditor → ChatGPT synthesis.

## Run locally
1. Use Python 3.11+.
2. Create a virtual environment and install `pip install -r requirements.txt`.
3. Copy `.env.example` to `.env` and set provider credentials.
4. Export the variables (or load them with your deployment secret manager).
5. Run `uvicorn app.main:app --host 127.0.0.1 --port 8000`.

Health: `GET /health`; review: `POST /review` with `{"prompt":"..."}`.

## Safety and production notes
- This service has no tools for GitHub writes, Google Sheets writes, bank reconciliation, or transaction deletion.
- All outputs are advisory. Human approval is required before any future code change or external action.
- Set `TEAM_ACCESS_PASSWORD` before exposing the service; protected endpoints fail closed if it is missing.
- The graph is currently stateless per request; add a durable checkpointer (e.g. PostgreSQL) before promising persistent conversation memory or resumable approvals.
- Provider model names are environment overrides; verify availability and account access before deployment.

## Read-only bank fee audit

The `POST /bank-fee-audit` endpoint reads two configured Google Sheets ranges and
returns deterministic counts plus a three-model review. It does not write to Sheets
or to the SchoolFinanceApp repository.

Configure these server-side environment variables:

- `GOOGLE_SERVICE_ACCOUNT_JSON`: the service-account JSON object as a single-line JSON string.
- `GOOGLE_SHEETS_SPREADSHEET_ID`: spreadsheet ID (not a public URL).
- `BANK_RECONCILIATION_RANGE`: A1 range including a header row for the bank reconciliation data.
- `TRANSACTIONS_RANGE`: A1 range including a header row for the transaction ledger.
- `TEAM_ACCESS_PASSWORD`: required bearer token for the agent endpoint; if absent, protected endpoints return 503.
- `AI_TEAM_OWNER_PASSWORD`: private owner-only password checked by both Next.js API routes; never share it with school managers.
- `AGENT_SERVICE_TOKEN`: set on the Next.js host to the same value as `TEAM_ACCESS_PASSWORD` on the agent service. Both routes fail closed if it is missing.

Share the spreadsheet with the service-account email as **Viewer**, not Editor.
The code requests only the `spreadsheets.readonly` OAuth scope. Never commit service
account JSON or spreadsheet IDs to Git. Keep them in deployment secrets.

The audit recognizes common Persian and English header names for bank transaction ID,
matched transaction ID, amount, description, status and date. It reports unrecognized
required columns instead of silently treating missing values as confirmed matches.
A repeated bank ID is a review candidate, not proof of a duplicate. The endpoint
returns row numbers and identifiers only; do not expose this endpoint publicly without
HTTPS, authentication, rate limiting and restricted network access.

The report is advisory. No automatic cleanup, transaction update, reconciliation,
or Google Sheets write operation exists. Human approval and a separately reviewed
write workflow would be required for any future mutation.
