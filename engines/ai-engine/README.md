# AI Engine

**Tanggung Jawab:** Menyediakan kemampuan AI untuk seluruh sistem.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /analyze` — Market analysis with AI
- `POST /predict` — Price/movement prediction
- `POST /plan` — Generate action plan
- `POST /reflect` — Evaluate past decision
- `POST /sentiment` — Sentiment analysis
- `POST /context` — Build AI context

## Events Published

- `ai.agent.decision.made`
- `ai.agent.reflection.completed`
- `ai.agent.learning.updated`

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
