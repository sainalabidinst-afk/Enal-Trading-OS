# Orchestrator Engine

**Tanggung Jawab:** Mengorkestrasi workflow lintas engine dan menangani long-running process.

## Certification Status

⚪ **Draft** — Scaffolding only

## Endpoints

- `GET /health` — Health check
- `POST /sagas` — Start saga
- `GET /sagas/:id` — Get saga status
- `POST /sagas/:id/retry` — Retry failed step
- `POST /sagas/:id/compensate` — Trigger compensation
- `POST /workflows` — Start cross-engine workflow

## Events Published

- `orchestration.saga.started`
- `orchestration.saga.step.completed`
- `orchestration.saga.step.failed`
- `orchestration.compensation.triggered`
- `orchestration.saga.completed`
- `orchestration.saga.failed`

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
