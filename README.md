# SchoolFinance AI Team

A private, owner-only multi-agent workspace for investigating and improving SchoolFinanceApp. It is isolated from the school app and never serves school managers.

## Current capabilities

- LangGraph workflow with configurable coordinator, reviewer, auditor, and synthesizer roles.
- Provider adapters for OpenAI, Anthropic, Google Gemini, and OpenAI-compatible endpoints (e.g. DeepSeek, Mistral, xAI/Grok, OpenRouter, and Ollama).
- SQLite-backed persistent conversation checkpoints in the Docker volume.
- Owner login with signed HttpOnly session cookie; no school-manager accounts or public registration.
- Read-only Google Sheets bank audit; no write, delete, or reconciliation actions.

## Safety principles

- Provider API keys belong only in server environment variables. Never commit secrets or put them in browser code.
- The first release is read-only with respect to SchoolFinanceApp and its financial data.
- No bank transaction, fee, reconciliation, or spreadsheet record may be changed or deleted by an agent.
- Code changes must be proposed on a separate branch and reviewed before merge.
- Model output is advisory and must be treated as untrusted input.

## Planned architecture

- `apps/web`: Persian, responsive web interface.
- `apps/server`: server-side orchestration for OpenAI, Anthropic, and Google Gemini.
- `packages/shared`: shared message and agent types.
- GitHub integration: read-only access to SchoolFinanceApp initially.

## Setup

Requirements: Node.js 20+ and npm.

1. Copy `.env.example` to `.env`.
2. Add provider API keys to the server environment only.
3. Run `npm install`.
4. Run `npm run dev`.

The provider integration will remain unavailable until valid API credentials are configured.

## Initial agent roles

- ChatGPT / OpenAI: coordinator and synthesis.
- Claude / Anthropic: code review and root-cause analysis.
- Gemini / Google: independent review and challenge.

The orchestration layer will let each model see the problem and previous model responses, then request critique and a final synthesis.