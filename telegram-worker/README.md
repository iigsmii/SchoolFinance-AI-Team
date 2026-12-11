# Telegram owner bot (Cloudflare Worker)

This is a separate, owner-only Telegram interface and lightweight multi-stage AI runtime. It does not modify or become a dependency of SchoolFinanceApp.

## Free runtime

The Worker uses the Cloudflare Workers AI binding and the `@cf/openai/gpt-oss-20b` model. Cloudflare documents a 10,000-Neuron daily free allocation on Workers Free; when the daily allocation is exhausted, inference stops until reset. Do not enable paid billing or add a payment method just to run this setup.

The four review roles run sequentially on the same hosted model: coordinator, code reviewer, independent QA/accounting-controls auditor, and synthesis. This is a four-stage workflow, not four independent model providers. Persistent conversation checkpoints are not enabled in this Worker-only version.

## Required Worker secrets

Set these under **Workers & Pages → schoolfinance-ai-telegram → Settings → Variables and Secrets**:

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's official BotFather.
- `TELEGRAM_WEBHOOK_SECRET`: random secret (1–256 characters; use letters, numbers, underscore, and hyphen).
- `TELEGRAM_OWNER_ID`: numeric Telegram user ID. Never use a username as an authorization identity.
- `AGENT_SERVICE_TOKEN`: optional until an owner-only dashboard connects; protects the private `POST /review` and `POST /bank-fee-audit` endpoints.

Never put secrets in Git or send them in chat.

## Deploy

From the repository root:

```sh
npx --yes wrangler@4 deploy --config telegram-worker/wrangler.toml
```

Health: `GET /health`

Webhook: `https://schoolfinance-ai-telegram.<your-workers-subdomain>.workers.dev/telegram/webhook`

Register it with Telegram's `setWebhook` API, supplying the same secret as `secret_token`. Do this only after setting Worker secrets and verifying the HTTPS endpoint. Do not enable `drop_pending_updates` unless intentionally discarding queued messages.

## Access and behavior

- Only the configured numeric owner ID is accepted.
- Only private chats are processed; groups and all other accounts are silently ignored.
- Telegram's webhook secret header is checked before parsing an update.
- `/start` and `/help` show usage; ordinary text runs the four-stage review; `/audit` remains unavailable until a read-only Google Sheets connection is configured.
- `POST /review` and `POST /bank-fee-audit` require a server-side bearer token.
- Model inference runs through Cloudflare's AI binding; no third-party provider key is required.

## Important limitations

- The free AI allocation is shared and capped daily. Once exhausted, model calls fail until the daily reset.
- The Worker-only runtime does not provide LangGraph's SQLite checkpoint persistence. Conversation memory needs a separate storage binding and implementation.
- The bank-fee audit is intentionally disabled until read-only Google Sheets credentials and exact ranges are configured.
- No GitHub write, Google Sheets write, bank reconciliation, or transaction deletion capability is included.
- Keep the existing dashboard Worker separate; this Worker does not replace it.
