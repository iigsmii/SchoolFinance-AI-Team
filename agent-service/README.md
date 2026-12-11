# LangGraph agent service

Python service for the private SchoolFinance AI Team. The graph runs a configurable four-role review:
coordinator → independent code reviewer → QA/accounting-controls auditor → synthesis.

## Run locally
1. Use Python 3.11+.
2. Create a virtual environment and install `pip install -r requirements.txt`.
3. Copy `.env.example` to `.env` and set provider credentials.
4. Run `uvicorn app.main:app --host 127.0.0.1 --port 8000`.

Health: `GET /health`; review: `POST /review` with `{"prompt":"...","conversation_id":"optional-stable-id"}`.

## Provider-neutral model registry

The four roles are `coordinator`, `reviewer`, `auditor`, and `synthesizer`.
Set `AI_TEAM_MODELS_JSON` to a JSON array. Each entry has `id`, `provider`, `model`,
`api_key_env`, `role`, optional `enabled`, and optional `base_url`.

Supported adapters:
- `openai`: OpenAI API.
- `anthropic`: Anthropic API.
- `google`: Gemini API.
- `openai-compatible`: any compatible endpoint, including DeepSeek, Mistral,
  xAI/Grok, OpenRouter, and self-hosted Ollama endpoints.

Example (store as a single-line JSON value in the server secret manager; never put API
key values inside this JSON):
```json
[
  {"id":"OpenAI","provider":"openai","model":"gpt-4.1","api_key_env":"OPENAI_API_KEY","role":"coordinator"},
  {"id":"DeepSeek","provider":"openai-compatible","model":"deepseek-chat","base_url":"https://api.deepseek.com/v1","api_key_env":"DEEPSEEK_API_KEY","role":"reviewer"},
  {"id":"Gemini","provider":"google","model":"gemini-2.5-pro","api_key_env":"GOOGLE_API_KEY","role":"auditor"},
  {"id":"Claude","provider":"anthropic","model":"claude-sonnet-4-5","api_key_env":"ANTHROPIC_API_KEY","role":"synthesizer"}
]
```

Every enabled role must have a model and its API key environment variable must exist.
To add another provider that exposes an OpenAI-compatible API, add a new roster entry
with its endpoint and a server-side key variable. Compatibility, model availability,
regional access, and pricing must be tested with the provider before enabling it.
No provider is considered active merely because its adapter is supported.

## Persistent conversations

LangGraph uses SQLite checkpointing at `PERSISTENCE_DB_PATH` (default
`/data/checkpoints.sqlite`). Docker Compose mounts a named volume at `/data`, so
checkpoints survive container restarts and image updates. The web client sends the
conversation ID back on each turn. Keep the volume and back it up securely; deleting
the volume deletes saved conversations. SQLite is intended for a single service
instance. Use PostgreSQL before horizontal scaling or multiple concurrent replicas.

## Safety and Google Sheets audit

- This service has no tools for GitHub writes, Google Sheets writes, bank reconciliation, or transaction deletion.
- All outputs are advisory. Human approval is required before any future code change or external action.
- Set `TEAM_ACCESS_PASSWORD`; protected endpoints fail closed if it is missing.
- Google Sheets scope is read-only. Share the spreadsheet with the service account as Viewer.
- `AI_TEAM_OWNER_PASSWORD` protects the Next.js owner dashboard; `AGENT_SERVICE_TOKEN` must match `TEAM_ACCESS_PASSWORD`.
- Never commit provider keys, service-account JSON, or real school/bank data.
- The graph stores conversation state in SQLite; treat the database as sensitive and restrict backups.
