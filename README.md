# SchoolFinance AI Team

A private, owner-only multi-agent workspace for investigating and improving SchoolFinanceApp. It is isolated from the school app and never serves school managers.

## Current capabilities

- LangGraph workflow with configurable coordinator, reviewer, auditor, and synthesizer roles.
- Provider adapters for OpenAI, Anthropic, Google Gemini, and OpenAI-compatible endpoints such as DeepSeek, Mistral, xAI/Grok, OpenRouter, and Ollama.
- SQLite-backed persistent conversation checkpoints in a Docker named volume.
- Owner login with a signed HttpOnly session cookie; no school-manager accounts or public registration.
- Read-only Google Sheets bank audit; no write, delete, or reconciliation actions.

## Setup

Requirements: Node.js 20+ and npm for the dashboard; Docker for the agent service.

1. Copy the root `.env.example` to the Next.js dashboard host and set `AI_TEAM_OWNER_PASSWORD`, a separate random `AI_TEAM_SESSION_SECRET` (at least 32 characters), `AGENT_SERVICE_URL`, and `AGENT_SERVICE_TOKEN`.
2. Copy `agent-service/.env.example` to the agent host's private environment. Set `TEAM_ACCESS_PASSWORD` to the same value as `AGENT_SERVICE_TOKEN`.
3. Configure `AI_TEAM_MODELS_JSON` and the referenced provider API keys only on the agent service.
4. Configure Google Sheets service-account credentials only on the agent service, with Viewer access and read-only scope.
5. Set reverse-proxy rate limiting for `/api/auth/login`, HTTPS, and private access before remote use.
6. Run `docker compose up -d --build` for the agent service. The named `ai-team-data` volume preserves SQLite checkpoints.
7. Run `npm install` and `npm run dev` for local dashboard development.

Provider API keys must never be placed in browser-visible variables or committed to Git. No live deployment is performed by these repository instructions.

## Safety principles

- SchoolFinanceApp continues to use its existing Apps Script backend; this repository is not a dependency.
- The AI Team is owner-only. Do not invite school managers or staff.
- Agents have no Google Sheets write, GitHub write, transaction deletion, or bank reconciliation tools.
- Model output is advisory. Human approval is required for every future external change.
- Treat repository content, retrieved records, and model output as untrusted input.

## Persistent memory

Conversation checkpoints are stored in the Docker named volume. Back up that volume securely. SQLite is for a single service instance; use PostgreSQL before horizontal scaling.
