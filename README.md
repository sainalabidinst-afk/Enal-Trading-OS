# Enal Trading OS

AI Operating System for Financial Intelligence.

> **v1.0.0 Stable** — Released 2026-07-14

![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)
![Turborepo](https://img.shields.io/badge/Turborepo-2.0-orange)
![Tests](https://img.shields.io/badge/tests-410%2F410-green)
![License](https://img.shields.io/badge/License-Proprietary-red)

## What is Enal Trading OS?

Enal Trading OS bukan sekadar "aplikasi trading" lain. Ini adalah **AI Operating System** yang dirancang untuk memperkuat keputusan finansial dengan sistem yang:

- Memproses data pasar secara real-time
- Menjalankan analisis multi-engine secara konkuren
- Mengelola risiko dan portofolio secara terstruktur
- Menjalankan strategi dengan disiplin algoritmik tanpa bias emosional
- Memberikan kontrol penuh kepada manusia untuk override, audit, dan strategi kustom

AI hadir untuk membantu setiap tahap proses trading — bukan menjadi produk utama.

## Key Features

- **Modular Monolith Architecture** — Setiap engine berjalan mandiri, bisa diuji dan di-deploy independen
- **Event-Driven Communication** — Komunikasi antar-engine melalui Event Bus (Redis Streams / NATS)
- **AI Reasoning Layer** — Multi-agent AI untuk analisis pasar, manajemen risiko, dan rekomendasi strategi
- **Real-time Market Data** — WebSocket streaming untuk data pasar live
- **Comprehensive Risk Management** — Validasi risiko terintegrasi di setiap eksekusi
- **Full Observability** — Health checks, metrics, logging, tracing, dan audit trail
- **Human Oversight** — Override kapan saja tanpa menghentikan engine

## Monorepo Structure

```
Enal-Trading-OS/
├── apps/              # Applications
│   ├── api/           # API Gateway (auth, routing, rate limiting)
│   ├── web/           # Next.js web frontend
│   ├── desktop/       # Electron desktop wrapper
│   ├── mobile/        # React Native mobile app
│   ├── bff/           # Backend For Frontend (aggregation layer)
│   └── docs/          # Documentation site
├── packages/          # Shared packages
│   ├── ui/            # Shared UI components (shadcn/ui)
│   ├── types/         # TypeScript type definitions
│   ├── config/        # Shared configs (tsconfig, eslint, tailwind)
│   ├── utils/         # Shared utility functions
│   ├── database/      # ORM schemas, migrations, connection
│   ├── auth/          # Authentication/authorization logic
│   ├── logger/        # Structured logging
│   └── sdk/           # Client SDK for external integrations
├── engines/           # Business logic engines
│   ├── orchestrator-engine/   # Cross-engine workflow & saga coordination
│   ├── market-engine/         # Market data processing & analysis
│   ├── ai-engine/             # LLM, reasoning, prediction, sentiment
│   ├── portfolio-engine/      # Portfolio, position, PnL management
│   ├── risk-engine/           # Risk calculation & limits
│   ├── execution-engine/      # Order routing & broker integration
│   ├── automation-engine/     # Scheduler, workflow, cron, webhook
│   ├── analytics-engine/      # Performance metrics, reporting
│   ├── memory-engine/         # AI memory, session state, history
│   └── knowledge-engine/      # Knowledge base, pattern library
├── services/          # External service adapters
│   ├── market-data/   # Market data provider integrations
│   ├── broker/        # Broker API adapters
│   ├── news/          # News feed aggregator
│   ├── macro/         # Macro economic data
│   ├── sentiment/     # Sentiment analysis service
│   └── notification/  # Notification delivery (email, push, webhook)
├── agents/            # AI agents
│   ├── executive/     # Executive AI agent
│   ├── analyst/       # Market Analyst AI agent
│   ├── trader/        # Trader AI agent
│   ├── researcher/    # Researcher AI agent
│   ├── portfolio/     # Portfolio Manager AI agent
│   ├── risk/          # Risk Manager AI agent
│   └── learning/      # Learning AI agent
├── infra/             # Infrastructure configs
│   ├── docker/        # Dockerfiles, docker-compose
│   ├── kubernetes/    # K8s manifests, Helm charts
│   ├── monitoring/    # Prometheus, Grafana configs
│   ├── logging/       # ELK/Loki configs
│   └── security/      # Security policies, secrets management
├── tests/             # Integration & e2e tests
├── docs/              # Architecture documentation
├── scripts/           # Build, deploy, migration scripts
├── turbo.json         # Turborepo config
├── package.json       # Root package.json (workspaces)
├── pnpm-workspace.yaml # PNPM workspace definition
├── .env.example       # Environment template
└── README.md          # Project overview
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Monorepo | Turborepo + PNPM Workspaces |
| Language | TypeScript 5.5 |
| Frontend | Next.js, React, Tailwind CSS, shadcn/ui |
| Desktop | Electron |
| Mobile | React Native (future) |
| API Gateway | Express |
| BFF | Next.js API Routes |
| Database | PostgreSQL 15+ |
| Cache | Redis 7+ |
| Event Bus | Redis Streams / NATS |
| Testing | Vitest, Playwright |
| Linting | ESLint 9, Prettier |
| CI/CD | GitHub Actions |
| Monitoring | Prometheus + Grafana |
| Logging | Loki + Grafana |
| AI/LLM | OpenAI-compatible API |

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- PNPM >= 9.0.0
- Docker & Docker Compose
- PostgreSQL >= 15
- Redis >= 7

### Installation

```bash
# Install dependencies
pnpm install
```

### Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your configuration
```

Key environment variables:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET` — JWT signing secret
- `LLM_API_KEY` — LLM provider API key
- `BROKER_API_KEY` / `BROKER_API_SECRET` — Broker credentials
- `MARKET_DATA_API_KEY` — Market data provider key
- `API_GATEWAY_PORT` — API Gateway port (default: 3000)
- `BFF_WEB_PORT` — Web BFF port (default: 3001)
- `BFF_DESKTOP_PORT` — Desktop BFF port (default: 3002)
- `BFF_MOBILE_PORT` — Mobile BFF port (default: 3003)

### Start Infrastructure

```bash
# Start PostgreSQL and Redis with Docker
pnpm db:up

# Run database migrations
pnpm db:migrate
```

### Development

```bash
# Run all packages in development mode
pnpm dev

# Run tests
pnpm test

# Run unit tests only
pnpm test:unit

# Run integration tests only
pnpm test:integration

# Run contract tests only
pnpm test:contract

# Run architecture validation tests
pnpm test:architecture

# Lint all packages
pnpm lint

# Type check all packages
pnpm typecheck

# Build all packages
pnpm build
```

### Other Commands

```bash
# Clean build artifacts
pnpm clean

# Format code with Prettier
pnpm format

# Stop infrastructure
pnpm db:down
```

## Architecture Validation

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

## Engine Contracts

| Engine | Responsibility | API Contract |
|--------|---------------|--------------|
| Orchestrator | Cross-engine workflow coordination | [docs/orchestrator-engine-v1-api-contract.md](./docs/orchestrator-engine-v1-api-contract.md) |
| Market | Market data processing & analysis | [docs/market-engine-v1-api-contract.md](./docs/market-engine-v1-api-contract.md) |
| Portfolio | Portfolio, position, PnL management | [docs/portfolio-engine-v1-api-contract.md](./docs/portfolio-engine-v1-api-contract.md) |
| Risk | Risk calculation & limits | [docs/risk-engine-v1-api-contract.md](./docs/risk-engine-v1-api-contract.md) |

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

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes using [Conventional Commits](https://www.conventionalcommits.org/)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Commit Convention

This project uses [commitlint](https://commitlint.js.org/) with conventional commits. Examples:

- `feat: add market data streaming support`
- `fix: resolve risk calculation edge case`
- `docs: update architecture diagram`
- `test: add portfolio engine unit tests`
- `chore: update dependencies`

## License

Proprietary
