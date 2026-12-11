# SchoolFinance AI Team

A private, mobile-friendly multi-agent workspace for investigating and improving SchoolFinanceApp.

## Current status

This repository contains the initial scaffold. Provider API calls are intentionally disabled until server-side credentials are configured.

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