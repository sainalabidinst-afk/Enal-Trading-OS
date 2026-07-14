import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "observability:telemetry" });

export interface TelemetryOptions {
  serviceName: string;
  version: string;
  environment: string;
}

export class Telemetry {
  constructor(private options: TelemetryOptions) {}

  recordEvent(name: string, properties?: Record<string, unknown>): void {
    logger.debug("Telemetry event", { name, properties, service: this.options.serviceName });
  }

  recordMetric(name: string, value: number, tags?: Record<string, string>): void {
    logger.debug("Telemetry metric", { name, value, tags, service: this.options.serviceName });
  }

  recordTrace(operationName: string, durationMs: number, success: boolean, metadata?: Record<string, unknown>): void {
    logger.debug("Telemetry trace", { operationName, durationMs, success, metadata, service: this.options.serviceName });
  }
}
