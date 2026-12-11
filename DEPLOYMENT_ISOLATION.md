# Deployment isolation: AI Team vs SchoolFinanceApp

## Non-negotiable boundary

The AI Team is a separate, optional management/review service. It is **not** part of the SchoolFinanceApp runtime.

- SchoolFinanceApp continues to run on its existing Google Apps Script backend.
- Do not change the Apps Script deployment, web-app URL, Android app configuration, API endpoints, DNS, or user login flow for this AI Team.
- Do not add a call from the school app to this service.
- If the AI Team is unavailable, filtered, or shut down, school users must continue using the app exactly as before.
- AI Team hosting location/provider can be selected independently. For administrators in Iran, verify reachability from the actual networks before choosing a host.
- Model providers' APIs may have separate regional/network restrictions.

## Current deployable unit

The FastAPI + LangGraph service is standalone. Docker Compose binds its API to 127.0.0.1 and persists checkpoints in a named Docker volume. Use HTTPS reverse proxy and owner authentication before remote access.

Never commit .env files, provider keys, service-account JSON, or real school/bank data.

## Access policy: owner only

The AI Team dashboard and backend are for the repository owner only. Do not create accounts for school managers, invite school staff, or expose the dashboard as a school-user feature. There is no public registration. The dashboard requires the owner secret and issues a signed, HttpOnly, SameSite=Strict session cookie for eight hours. Configure independent random values for `AI_TEAM_OWNER_PASSWORD` and `AI_TEAM_SESSION_SECRET`; configure reverse-proxy rate limiting on the login route. The backend additionally requires its private bearer token.

## Operational guarantee

The AI Team is not a dependency of SchoolFinanceApp. No AI Team deployment step should require redeploying Apps Script or publishing a new Android APK. All model outputs are advisory and all external changes require human approval.
