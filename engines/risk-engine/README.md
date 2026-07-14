# Risk Engine

**Tanggung Jawab:** Menjamin setiap tindakan tidak melebihi batas risiko yang ditetapkan.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /validate-order` — Validate order before execution
- `POST /limits` — Set risk limit
- `GET /limits/:id` — Get risk limit
- `GET /limits` — List risk limits
- `GET /exposure` — Current exposure
- `GET /alerts` — Risk alerts
- `POST /alerts/:id/acknowledge` — Acknowledge alert

## Events Published

- `risk.limit.approached`
- `risk.limit.breached`
- `risk.alert.generated`

## Events Subscribed

- `execution.order.placed` → validate before fill
- `portfolio.position.opened` → update exposure

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
