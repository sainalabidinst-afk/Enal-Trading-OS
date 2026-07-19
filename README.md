# Enal Trading OS

AI Operating System for Financial Intelligence.

> **v1.0.0 Stable** — Released 2026-07-14

## Monorepo Structure

This project uses **Turborepo** with **PNPM workspaces**.

```
Enal-Trading-OS/
├── apps/          # Applications (web, desktop, mobile, api, bff)
├── packages/      # Shared packages (ui, types, config, utils, database, auth, logger, sdk)
├── engines/       # Business logic engines
├── services/      # External service adapters
├── agents/        # AI agents
├── infra/         # Infrastructure configs
├── tests/         # Integration & e2e tests
├── docs/          # Architecture documentation
└── scripts/       # Build, deploy, migration scripts
```

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- PNPM >= 9.0.0
- Docker & Docker Compose
- PostgreSQL >= 15
- Redis >= 7

### Installation

```bash
pnpm install
```

### Development

```bash
# Start infrastructure (PostgreSQL, Redis)
pnpm db:up

# Run all packages in development mode
pnpm dev

# Run tests
pnpm test

# Lint
pnpm lint

# Type check
pnpm typecheck

# Build all packages
pnpm build
```

### Architecture Validation

```bash
# Run architecture validation tests
pnpm test:architecture
```

## Documentation

See [docs/](./docs/) for complete architecture documentation.

- [Vision](./docs/vision.md)
- [Architecture](./docs/architecture.md)
- [Domain Model](./docs/domain-model.md)
- [API Specification](./docs/api-spec.md)
- [OpenAPI Spec](./docs/architecture/openapi.yaml)
- [Engine Contracts](./docs/engine-contracts.md)
- [Database Design](./docs/database.md)
- [State Machine](./docs/state-machine.md)
- [Sequence Diagrams](./docs/sequence-diagrams.md)
- [Component Diagram](./docs/component-diagram.md)
- [ADR](./docs/architecture/adr-000-architecture-baseline-ratification.md)
- [Coding Standards](./docs/coding-standards.md)
- [Testing Blueprint](./docs/testing-blueprint.md)
- [UX Blueprint](./docs/ux-blueprint.md)
- [Roadmap](./docs/roadmap.md)
- [Operations Runbook](./docs/operations/runbook.md)
- [SLO/SLI Definitions](./docs/operations/slo-sli.md)
- [Log Retention](./docs/operations/log-retention.md)
- [Secret Rotation](./docs/operations/secret-rotation.md)

## Release Status

| Version | Status | Date |
|---------|--------|------|
| v1.0.0-rc1 | Release Candidate | 2026-07-14 |
| v1.0.0 | Stable Release | 2026-07-14 |

### Release Summary

- **410/410** tests passing
- **0** circular dependencies
- All RC gates passed: RC-1 through RC-5
- Complete observability: health checks, metrics, logging, tracing
- Frontend: web, mobile, desktop, docs
- BFF: all engine routes mounted
- AI: Trading Intelligence Layer with human oversight

## License

Proprietary
