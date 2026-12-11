# Telegram owner bot (Cloudflare Worker)

This is a separate Telegram webhook adapter. It does not modify or become a dependency of SchoolFinanceApp.

## Required Worker secrets

Set these under **Workers & Pages → schoolfinance-ai-telegram → Settings → Variables and Secrets**:

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's official BotFather.
- `TELEGRAM_WEBHOOK_SECRET`: a random secret (1–256 characters; use letters, numbers, underscore, and hyphen).
- `TELEGRAM_OWNER_ID`: your numeric Telegram user ID. Never use a username as an authorization identity.
- `AGENT_SERVICE_URL`: HTTPS base URL of the separately hosted FastAPI service.
- `AGENT_SERVICE_TOKEN`: same secret as `TEAM_ACCESS_PASSWORD` on the agent service.

Never put any of these values in Git or send them in chat. The model provider keys remain only on the agent-service host.

## Deploy

From the repository root (the Cloudflare Git integration uses this command):

```sh
npx --yes wrangler@4 deploy --config telegram-worker/wrangler.toml
```

The same command can be run locally from the repository root.

The webhook URL is:

```
https://schoolfinance-ai-telegram.<your-workers-subdomain>.workers.dev/telegram/webhook
```

Register it with Telegram's `setWebhook` API, supplying the same secret as `secret_token`. Do this only after setting the Worker secrets and verifying the HTTPS endpoint. Do not enable `drop_pending_updates` unless intentionally discarding queued messages.

## Access and behavior

- Only the configured numeric owner ID is accepted.
- Only private chats are processed; groups and all other accounts are silently ignored.
- Telegram's webhook secret header is checked before parsing an update.
- `/start` and `/help` show usage; ordinary text is sent to the protected `POST /review` endpoint; `/audit` calls the read-only `POST /bank-fee-audit` endpoint.
- Agent-service access uses a server-side bearer token. No provider API key is exposed to Telegram or the browser.
- The Worker acknowledges Telegram promptly and performs processing in `waitUntil`.

## Important deployment boundary

The Worker is only the Telegram adapter. It cannot run LangGraph, SQLite, or the FastAPI service. The agent service must be deployed separately on a reachable HTTPS host before actual AI responses work. If it is not deployed, the bot can still confirm that it is connected but will explain that the AI service is not configured.

Before registering the webhook, verify that the Worker is reachable from Telegram and that the agent host is reachable from Cloudflare Workers. Keep the existing dashboard deployment separate; this Worker does not replace it.
