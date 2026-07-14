# Enal Trading OS

AI Operating System for Financial Intelligence.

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
├── docs/          # Sprint 0 blueprint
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
- [Engine Contracts](./docs/engine-contracts.md)
- [Database Design](./docs/database.md)
- [State Machine](./docs/state-machine.md)
- [Sequence Diagrams](./docs/sequence-diagrams.md)
- [Component Diagram](./docs/component-diagram.md)
- [ADR](./docs/adr.md)
- [Coding Standards](./docs/coding-standards.md)
- [Testing Blueprint](./docs/testing-blueprint.md)
- [UX Blueprint](./docs/ux-blueprint.md)

## Sprint Status

- **Sprint 0**: Blueprint — ✅ Complete & Frozen
- **Sprint 1**: Monorepo & Foundation — 🚧 In Progress

## License

Proprietary
