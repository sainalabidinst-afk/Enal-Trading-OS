/**
 * Enal Trading OS — Runtime Kernel
 *
 * Responsibilities:
 * - Bootstrap application runtime
 * - Load configuration
 * - Initialize logging
 * - Wire dependencies
 * - Register health checks
 * - Manage graceful shutdown
 */

import { loadEnv, getDeploymentProfile, isProduction } from "@enaltrading/config";
import { createLogger, setCurrentTraceId } from "@enaltrading/logger";

export interface KernelConfig {
  env: ReturnType<typeof loadEnv>;
  profile: ReturnType<typeof getDeploymentProfile>;
  logger: ReturnType<typeof createLogger>;
  traceId?: string;
}

export interface ServiceRegistration {
  name: string;
  initialize: () => Promise<void> | void;
  healthCheck?: () => Promise<{ status: string }> | { status: string };
  shutdown?: () => Promise<void> | void;
}

export class RuntimeKernel {
  private static instance: RuntimeKernel;
  private readonly logger = createLogger({ name: "kernel" });
  private readonly services = new Map<string, ServiceRegistration>();
  private readonly startedAt = new Date();

  private constructor(private readonly config: KernelConfig) {
    RuntimeKernel.instance = this;
  }

  static create(): RuntimeKernel {
    const env = loadEnv();
    const profile = getDeploymentProfile(env);
    const logger = createLogger({ name: "kernel" });

    const config: KernelConfig = {
      env,
      profile,
      logger,
    };

    return new RuntimeKernel(config);
  }

  static getInstance(): RuntimeKernel {
    if (!RuntimeKernel.instance) {
      throw new Error("RuntimeKernel not initialized. Call RuntimeKernel.create() first.");
    }
    return RuntimeKernel.instance;
  }

  register(registration: ServiceRegistration): void {
    if (this.services.has(registration.name)) {
      throw new Error(`Service already registered: ${registration.name}`);
    }
    this.services.set(registration.name, registration);
    this.logger.info("Service registered", { service: registration.name });
  }

  async bootstrap(): Promise<void> {
    this.logger.info("Bootstrapping Enal Trading OS", {
      env: this.config.env.nodeEnv,
      port: this.config.env.port,
      profile: this.config.profile.name,
    });

    for (const [name, service] of this.services) {
      this.logger.info("Initializing service", { service: name });
      const start = Date.now();
      try {
        await service.initialize();
        this.logger.info("Service initialized", { service: name, durationMs: Date.now() - start });
      } catch (error) {
        this.logger.error("Service initialization failed", { service: name, error });
        throw error;
      }
    }

    this.logger.info("Bootstrap complete", {
      services: Array.from(this.services.keys()),
      uptime: Date.now() - this.startedAt.getTime(),
    });
  }

  async health(): Promise<Record<string, { status: string; error?: string }>> {
    const results: Record<string, { status: string; error?: string }> = {};

    for (const [name, service] of this.services) {
      try {
        const check = await Promise.resolve(service.healthCheck?.());
        results[name] = check ?? { status: "healthy" };
      } catch (error: any) {
        results[name] = { status: "error", error: error.message };
      }
    }

    return results;
  }

  async shutdown(): Promise<void> {
    this.logger.info("Shutting down runtime kernel");

    const entries = Array.from(this.services.entries());
    for (const [name, service] of entries) {
      try {
        await Promise.resolve(service.shutdown?.());
        this.logger.info("Service shutdown complete", { service: name });
      } catch (error) {
        this.logger.error("Service shutdown failed", { service: name, error });
      }
    }

    this.services.clear();
    this.logger.info("Shutdown complete");
  }

  getConfig(): KernelConfig {
    return this.config;
  }
}
