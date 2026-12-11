# LangGraph migration plan

The first UI scaffold called three provider APIs directly from a Next.js route. That is a basic parallel call pattern, not a durable multi-agent orchestration system. The new direction is a separate Python LangGraph service.

## Current graph
1. ChatGPT: initial architecture analysis.
2. Claude: skeptical code review using the first analysis.
3. Gemini: independent QA/accounting-controls audit using both previous reviews.
4. ChatGPT: synthesis with disagreements, evidence gaps, diagnostic steps, and regression tests.

## Guardrails
- No production write tools are registered.
- No Google Sheets or bank-data mutation.
- No automatic merge/deploy.
- Future code changes must be proposed on a branch and explicitly approved.
- Never place provider keys in browser code or commit real secrets.

## Next milestones
- Connect the Next.js UI to the private service through a server-side proxy.
- Add authenticated deployment and secret management.
- Add read-only GitHub repository retrieval with strict path/size limits.
- Add persisted threads/checkpointing and an explicit human approval interrupt before any proposed write action.
- Add automated tests, cost limits, per-agent budgets, retries, and tracing.
