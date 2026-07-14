# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-07-14

### Added
- Full trading operating system with 8 specialized engines (Market, Execution, Risk, Portfolio, Automation, AI, Orchestrator, Memory)
- AI Trading Intelligence Layer with fundamental analysis, news summarization, strategy optimization, and risk recommendations
- Web, mobile, desktop, and docs frontend applications
- BFF (Backend for Frontend) with routes for all engines
- SDK package for client integrations
- Shared packages: types, config, logger, metrics, observability, database, auth, persistence, testing, UI, utils
- External service adapters: broker, market-data, news, notification, sentiment, macro
- AI agents: analyst, executive, learning, portfolio, researcher, risk, trader
- Complete observability: health checks, metrics (Prometheus), logging with traceId propagation, distributed tracing
- Runbook with 8 incident scenarios
- Alerting rules and thresholds
- Backup/restore procedures with RPO/RTO and disaster recovery
- Deployment guide and rollback procedures
- Helm charts for Kubernetes deployment
- Docker Compose for local development and testing

### Changed
- Architecture freeze enforced: Event Contract, ExecutionContext, Domain Model, Engine Contract, packages/types
- All AI decisions must flow through Risk Engine and Execution Engine
- Human oversight mandatory: approve, reject, override, explainability

### Fixed
- Optimized `getOHLC` query performance in market-engine for 100K candles (O(n log n) -> O(n))

### Security
- No P0/P1 vulnerabilities
- SBOM generated
- Security scan passed

### Documentation
- Complete architecture documentation (20+ documents)
- API specification
- Engine contracts
- Database design
- State machines
- Sequence diagrams
- Component diagrams
- ADRs
- Coding standards
- Testing blueprint
- UX blueprint

### Tests
- 410/410 tests passing
- 0 circular dependencies
- All RC gates passed: RC-1 through RC-5

## [1.0.0-rc1] - 2026-07-14

### Added
- Release Candidate 1 assembly
- All RC gates passed
- Release package ready

[Unreleased]: https://github.com/sainalabidinst-afk/Enal-Trading-OS/compare/v1.0.0...HEAD
