# Portfolio Engine

**Tanggung Jawab:** Mengelola seluruh aspek portofolio.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /portfolios` — Create portfolio
- `GET /portfolios/:id` — Get portfolio
- `GET /portfolios` — List portfolios
- `GET /summary` — Portfolio summary
- `GET /positions` — List positions
- `GET /pnl` — PnL history
- `GET /allocation` — Asset allocation
- `GET /metrics` — Performance metrics

## Events Published

- `portfolio.position.opened`
- `portfolio.position.closed`
- `portfolio.pnl.updated`
- `portfolio.pnl.threshold`

## Events Subscribed

- `execution.order.filled` → update position
- `execution.order.rejected` → log rejection

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
