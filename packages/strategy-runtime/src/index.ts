/**
 * Enal Trading OS — Strategy Runtime
 *
 * Plugin-based strategy execution engine.
 *
 * Components:
 * - StrategyPlugin interface
 * - PluginRegistry
 * - PluginSandbox
 * - LifecycleManager
 * - StrategyRuntime
 * - Built-in strategies: SMC, ICT, Wyckoff, EMA, Volume Profile, Order Flow, AI
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "strategy-runtime" });

// ============================================================================
// Plugin Types
// ============================================================================

export interface StrategyContext {
    symbolId: string;
    timeframe: string;
    marketIntelligence?: unknown;
    features?: unknown;
    featureValues?: Record<string, number | Record<string, number>>;
    traceId: string;
}

export interface StrategySignal {
  strategyId: string;
  strategyName: string;
  symbolId: string;
  timeframe: string;
  type: "buy" | "sell" | "hold" | "exit";
  confidence: number;
  reason: string;
  evidence: Record<string, unknown>;
  timestamp: Date;
}

export interface StrategyPlugin {
  id: string;
  name: string;
  version: string;
  description: string;
  supportedTimeframes: string[];
  initialize(): Promise<void> | void;
  evaluate(context: StrategyContext): Promise<StrategySignal | null>;
  shutdown(): Promise<void> | void;
}

// ============================================================================
// Plugin Registry
// ============================================================================

export class PluginRegistry {
  private readonly plugins = new Map<string, StrategyPlugin>();
  private readonly logger = createLogger({ name: "strategy-runtime:registry" });

  register(plugin: StrategyPlugin): void {
    if (this.plugins.has(plugin.id)) {
      throw new Error(`Plugin already registered: ${plugin.id}`);
    }
    this.plugins.set(plugin.id, plugin);
    this.logger.info("Plugin registered", { id: plugin.id, name: plugin.name, version: plugin.version });
  }

  get(id: string): StrategyPlugin | undefined {
    return this.plugins.get(id);
  }

  getAll(): StrategyPlugin[] {
    return Array.from(this.plugins.values());
  }

  getByTimeframe(timeframe: string): StrategyPlugin[] {
    return this.getAll().filter((p) => p.supportedTimeframes.includes(timeframe) || p.supportedTimeframes.includes("*"));
  }

  async initializeAll(): Promise<void> {
    for (const plugin of this.plugins.values()) {
      this.logger.info("Initializing plugin", { id: plugin.id });
      await plugin.initialize();
    }
  }

  async shutdownAll(): Promise<void> {
    for (const plugin of this.plugins.values()) {
      this.logger.info("Shutting down plugin", { id: plugin.id });
      await plugin.shutdown();
    }
  }
}

// ============================================================================
// Plugin Sandbox
// ============================================================================

export interface SandboxConfig {
  timeoutMs: number;
  maxMemoryMB: number;
  allowedImports: string[];
}

export class PluginSandbox {
  private readonly logger = createLogger({ name: "strategy-runtime:sandbox" });
  private readonly config: SandboxConfig;

  constructor(config: Partial<SandboxConfig> = {}) {
    this.config = {
      timeoutMs: config.timeoutMs || 5000,
      maxMemoryMB: config.maxMemoryMB || 128,
      allowedImports: config.allowedImports || [],
    };
  }

  async execute<T>(plugin: StrategyPlugin, context: StrategyContext): Promise<T | null> {
    const startTime = Date.now();

    try {
      const result = await Promise.race([
        plugin.evaluate(context as any),
        new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error(`Plugin ${plugin.id} timed out`)), this.config.timeoutMs)
        ),
      ]);

      const duration = Date.now() - startTime;
      this.logger.debug("Plugin executed", { plugin: plugin.id, durationMs: duration });

      return result as T;
    } catch (error) {
      this.logger.error("Plugin execution failed", { plugin: plugin.id, error });
      return null;
    }
  }
}

// ============================================================================
// Lifecycle Manager
// ============================================================================

export type PluginStatus = "draft" | "active" | "paused" | "stopped" | "error";

export interface PluginLifecycle {
  id: string;
  status: PluginStatus;
  lastEvaluated?: Date;
  errorCount: number;
  lastError?: string;
}

export class LifecycleManager {
  private readonly lifecycles = new Map<string, PluginLifecycle>();
  private readonly logger = createLogger({ name: "strategy-runtime:lifecycle" });

  register(pluginId: string): void {
    this.lifecycles.set(pluginId, {
      id: pluginId,
      status: "draft",
      errorCount: 0,
    });
  }

  setActive(pluginId: string): void {
    const lifecycle = this.lifecycles.get(pluginId);
    if (lifecycle) {
      lifecycle.status = "active";
      this.logger.info("Plugin activated", { pluginId });
    }
  }

  setPaused(pluginId: string): void {
    const lifecycle = this.lifecycles.get(pluginId);
    if (lifecycle) {
      lifecycle.status = "paused";
      this.logger.info("Plugin paused", { pluginId });
    }
  }

  recordError(pluginId: string, error: string): void {
    const lifecycle = this.lifecycles.get(pluginId);
    if (lifecycle) {
      lifecycle.errorCount++;
      lifecycle.lastError = error;
      lifecycle.status = "error";
      this.logger.error("Plugin error recorded", { pluginId, error, count: lifecycle.errorCount });
    }
  }

  getLifecycle(pluginId: string): PluginLifecycle | undefined {
    return this.lifecycles.get(pluginId);
  }

  getAll(): PluginLifecycle[] {
    return Array.from(this.lifecycles.values());
  }
}

// ============================================================================
// Strategy Runtime
// ============================================================================

export interface StrategyEvaluationResult {
  signals: StrategySignal[];
  executedPlugins: string[];
  failedPlugins: string[];
  durationMs: number;
}

export class StrategyRuntime {
  private readonly logger = createLogger({ name: "strategy-runtime:runtime" });
  private readonly registry: PluginRegistry;
  private readonly sandbox: PluginSandbox;
  private readonly lifecycle: LifecycleManager;
  private readonly eventBus: EventBus;

  constructor(
    registry: PluginRegistry,
    sandbox: PluginSandbox,
    lifecycle: LifecycleManager,
    eventBus: EventBus
  ) {
    this.registry = registry;
    this.sandbox = sandbox;
    this.lifecycle = lifecycle;
    this.eventBus = eventBus;
  }

  async evaluate(context: StrategyContext): Promise<StrategyEvaluationResult> {
    const startTime = Date.now();
    const plugins = this.registry.getByTimeframe(context.timeframe);
    const signals: StrategySignal[] = [];
    const executedPlugins: string[] = [];
    const failedPlugins: string[] = [];

    this.logger.info("Evaluating strategies", { symbolId: context.symbolId, timeframe: context.timeframe, pluginCount: plugins.length });

    for (const plugin of plugins) {
      try {
        const signal = await this.sandbox.execute<StrategySignal | null>(plugin, context);
        if (signal) {
          signals.push(signal);
          executedPlugins.push(plugin.id);

          await this.eventBus.publish(
            "strategy.signal.generated",
            "strategy-runtime",
            signal,
            { priority: "high" }
          );
        }
      } catch (error) {
        failedPlugins.push(plugin.id);
        this.lifecycle.recordError(plugin.id, error instanceof Error ? error.message : String(error));
      }
    }

    const durationMs = Date.now() - startTime;

    this.logger.info("Strategy evaluation complete", {
      symbolId: context.symbolId,
      signalCount: signals.length,
      executedPlugins,
      failedPlugins,
      durationMs,
    });

    return {
      signals,
      executedPlugins,
      failedPlugins,
      durationMs,
    };
  }
}

// ============================================================================
// Built-in Strategies
// ============================================================================

export class SMCStrategy implements StrategyPlugin {
  id = "smc";
  name = "Smart Money Concepts";
  version = "1.0.0";
  description = "Detects BOS, CHOCH, FVG, Order Blocks, Liquidity Sweeps";
  supportedTimeframes = ["5m", "15m", "1h", "4h", "1d"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class ICTStrategy implements StrategyPlugin {
  id = "ict";
  name = "ICT Concepts";
  version = "1.0.0";
  description = "Implements ICT trading concepts";
  supportedTimeframes = ["5m", "15m", "1h", "4h"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class WyckoffStrategy implements StrategyPlugin {
  id = "wyckoff";
  name = "Wyckoff Method";
  version = "1.0.0";
  description = "Wyckoff accumulation/distribution phases";
  supportedTimeframes = ["1h", "4h", "1d"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class EMAStrategy implements StrategyPlugin {
  id = "ema";
  name = "EMA Crossover";
  version = "1.0.0";
  description = "EMA crossover strategy";
  supportedTimeframes = ["5m", "15m", "1h", "4h", "1d"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class VolumeProfileStrategy implements StrategyPlugin {
  id = "volume-profile";
  name = "Volume Profile";
  version = "1.0.0";
  description = "Volume profile analysis";
  supportedTimeframes = ["1h", "4h", "1d"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class OrderFlowStrategy implements StrategyPlugin {
  id = "order-flow";
  name = "Order Flow";
  version = "1.0.0";
  description = "Order flow analysis";
  supportedTimeframes = ["1m", "5m", "15m"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class AIStrategy implements StrategyPlugin {
  id = "ai";
  name = "AI Strategy";
  version = "1.0.0";
  description = "AI-powered strategy";
  supportedTimeframes = ["5m", "15m", "1h", "4h"];

  initialize(): Promise<void> {
    return Promise.resolve();
  }

  async evaluate(context: StrategyContext): Promise<StrategySignal | null> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return null;
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}
