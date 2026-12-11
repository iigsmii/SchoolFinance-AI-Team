# Deployment isolation: AI Team vs SchoolFinanceApp

## Non-negotiable boundary

The AI Team is a separate, optional management/review service. It is **not** part of the SchoolFinanceApp runtime.

- SchoolFinanceApp continues to run on its existing Google Apps Script backend.
- Do not change the Apps Script deployment, web-app URL, Android app configuration, API endpoints, DNS, or user login flow for this AI Team.
- Do not add a call from the school app to this service.
- If the AI Team is unavailable, filtered, or shut down, school users must continue using the app exactly as before.
- AI Team hosting location/provider can be selected independently. For administrators in Iran, prefer a host and domain that are reachable without a VPN; verify reachability from the actual networks before inviting anyone.
- The model providers' own APIs may have separate regional/network restrictions. Hosting the dashboard locally does not guarantee that every external model API is reachable.

## Current deployable unit

`agent-service/` is a standalone FastAPI + LangGraph service. The included Dockerfile builds only this service. The root Compose file binds it to `127.0.0.1:8000` so it is not exposed directly to the public internet by default.

To start on a Docker host:

1. Copy `agent-service/.env.example` to `agent-service/.env`.
2. Fill only the provider keys and a long random `TEAM_ACCESS_PASSWORD` in that private file / host secret manager.
3. Run `docker compose up -d --build`.
4. Put an HTTPS reverse proxy and administrator authentication in front of it before remote access.
5. Check `GET /health` locally. Do not expose `/review` without authentication and HTTPS.

Never commit `.env`, provider keys, service-account JSON, or real school/bank data.

## Before public use

- Choose a hosting provider only after confirming that the admin dashboard and model API endpoints are reachable from the intended users' networks without a VPN.
- Add rate limiting, request-size limits, log redaction, and a durable LangGraph checkpointer.
- Configure a separate access password for the dashboard and the backend bearer token.
- Validate API costs and provider availability with spending limits.
- Keep Google Sheets access read-only and use a Viewer service account. Never grant agents write/delete permissions.
- Run automated tests and a deployment smoke test. This repository change alone does not deploy the service.

## Operational guarantee

The AI Team may inspect code and authorized read-only reports, but it must not be a dependency of SchoolFinanceApp. No AI Team deployment step should require redeploying Apps Script or publishing a new Android APK.
