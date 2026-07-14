import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "observability:health" });

export interface HealthCheck {
  name: string;
  check: () => Promise<{ healthy: boolean; details?: Record<string, unknown> }>;
}

export interface HealthStatus {
  healthy: boolean;
  checks: Array<{
    name: string;
    healthy: boolean;
    details?: Record<string, unknown>;
    error?: string;
  }>;
  timestamp: Date;
}

export class HealthProbes {
  private checks: HealthCheck[] = [];

  register(check: HealthCheck): void {
    this.checks.push(check);
    logger.debug("Health check registered", { name: check.name });
  }

  async check(): Promise<HealthStatus> {
    const results = await Promise.all(
      this.checks.map(async (check) => {
        try {
          const result = await check.check();
          return { name: check.name, healthy: result.healthy, details: result.details };
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown error";
          logger.error("Health check failed", { name: check.name, error: message });
          return { name: check.name, healthy: false, error: message };
        }
      })
    );

    const healthy = results.every((r) => r.healthy);
    return {
      healthy,
      checks: results,
      timestamp: new Date(),
    };
  }

  async liveness(): Promise<{ status: string }> {
    return { status: "alive" };
  }

  async readiness(): Promise<{ status: string; checks: HealthStatus["checks"] }> {
    const status = await this.check();
    return {
      status: status.healthy ? "ready" : "not_ready",
      checks: status.checks,
    };
  }
}
