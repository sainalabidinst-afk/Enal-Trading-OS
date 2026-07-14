# Execution Engine

**Tanggung Jawab:** Menjalankan order sesuai strategi.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /orders` — Place order
- `GET /orders/:id` — Get order
- `POST /orders/:id/cancel` — Cancel order
- `GET /orders` — List orders
- `GET /orders/:id/fills` — Get order fills

## Events Published

- `execution.order.placed`
- `execution.order.filled`
- `execution.order.rejected`
- `execution.order.cancelled`

## Events Subscribed

- `risk.limit.breached` → cancel pending orders if needed

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
