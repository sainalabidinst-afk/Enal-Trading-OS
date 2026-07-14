# Automation Engine

**Tanggung Jawab:** Menjalankan strategi dan workflow secara otomatis.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /strategies` — Create strategy
- `POST /strategies/:id/start` — Start strategy
- `POST /strategies/:id/stop` — Stop strategy
- `GET /strategies` — List strategies
- `POST /workflows` — Create workflow
- `POST /workflows/:id/start` — Start workflow

## Events Published

- `automation.strategy.started`
- `automation.strategy.stopped`
- `automation.strategy.error`
- `automation.task.completed`
- `automation.task.failed`

## Events Subscribed

- `market.ohlc.*` → trigger strategy evaluation
- `risk.limit.breached` → auto-stop strategy

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
