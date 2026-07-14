import {
  MarketDataProvider,
  ProviderConfig,
  ProviderEndpoint,
  ReconnectConfig,
  RateLimitConfig,
  ProviderStatus,
  ProviderHealth,
} from "./provider-interface";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "market-engine:production-provider" });

interface TokenBucket {
  tokens: number;
  lastRefill: number;
}

export class ProductionMarketDataProvider implements MarketDataProvider {
  name = "production";
  private config: ProviderConfig;
  private activeEndpoint: ProviderEndpoint;
  private status: ProviderStatus = ProviderStatus.Disconnected;
  private health: ProviderHealth;
  private requestTimestamps: number[] = [];
  private tokenBucket: TokenBucket;
  private consecutiveFailures = 0;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(config: ProviderConfig) {
    this.config = config;
    this.activeEndpoint = config.primary;
    this.tokenBucket = {
      tokens: config.rateLimit.maxRequestsPerSecond,
      lastRefill: Date.now(),
    };
    this.health = {
      status: ProviderStatus.Disconnected,
      consecutiveFailures: 0,
      totalRequests: 0,
      totalFailures: 0,
      connected: false,
    };
  }

  async fetchSymbols(): Promise<any[]> {
    this.ensureConnected();
    this.recordRequest();
    try {
      const response = await this.fetchWithTimeout(this.activeEndpoint, "/symbols");
      this.onSuccess();
      return response;
    } catch (error) {
      this.onFailure(error instanceof Error ? error.message : "Unknown error");
      if (this.config.fallback) {
        return this.fallbackFetch(this.config.fallback, "/symbols");
      }
      throw error;
    }
  }

  async fetchOHLC(symbolId: string, timeframe: string, from?: Date, to?: Date): Promise<any[]> {
    this.ensureConnected();
    this.recordRequest();
    const params = new URLSearchParams({ symbolId, timeframe });
    if (from) params.set("from", from.toISOString());
    if (to) params.set("to", to.toISOString());
    try {
      const response = await this.fetchWithTimeout(this.activeEndpoint, `/ohlc?${params}`);
      this.onSuccess();
      return response;
    } catch (error) {
      this.onFailure(error instanceof Error ? error.message : "Unknown error");
      if (this.config.fallback) {
        return this.fallbackFetch(this.config.fallback, `/ohlc?${params}`);
      }
      throw error;
    }
  }

  async fetchTicks(symbolId: string, from?: Date, to?: Date): Promise<any[]> {
    this.ensureConnected();
    this.recordRequest();
    const params = new URLSearchParams({ symbolId });
    if (from) params.set("from", from.toISOString());
    if (to) params.set("to", to.toISOString());
    try {
      const response = await this.fetchWithTimeout(this.activeEndpoint, `/ticks?${params}`);
      this.onSuccess();
      return response;
    } catch (error) {
      this.onFailure(error instanceof Error ? error.message : "Unknown error");
      if (this.config.fallback) {
        return this.fallbackFetch(this.config.fallback, `/ticks?${params}`);
      }
      throw error;
    }
  }

  async fetchOrderBook(symbolId: string): Promise<any> {
    this.ensureConnected();
    this.recordRequest();
    try {
      const response = await this.fetchWithTimeout(this.activeEndpoint, `/orderbook?symbolId=${symbolId}`);
      this.onSuccess();
      return response;
    } catch (error) {
      this.onFailure(error instanceof Error ? error.message : "Unknown error");
      if (this.config.fallback) {
        return this.fallbackFetch(this.config.fallback, `/orderbook?symbolId=${symbolId}`);
      }
      throw error;
    }
  }

  isConnected(): boolean {
    return this.status === ProviderStatus.Connected || this.status === ProviderStatus.Reconnecting;
  }

  getHealth(): ProviderHealth {
    return { ...this.health };
  }

  getStatus(): ProviderStatus {
    return this.status;
  }

  async shutdown(): Promise<void> {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.status = ProviderStatus.Disconnected;
    logger.info("Provider shutdown", { name: this.name });
  }

  private async fetchWithTimeout(endpoint: ProviderEndpoint, path: string): Promise<any> {
    const url = `${endpoint.baseUrl}${path}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), endpoint.timeoutMs);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          ...(endpoint.apiKey ? { "X-API-Key": endpoint.apiKey } : {}),
          "Content-Type": "application/json",
        },
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`Provider ${endpoint.name} responded with ${response.status}: ${response.statusText}`);
      }
      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as Error).name === "AbortError") {
        throw new Error(`Provider ${endpoint.name} request timeout after ${endpoint.timeoutMs}ms`);
      }
      throw error;
    }
  }

  private async fallbackFetch(endpoint: ProviderEndpoint, path: string): Promise<any> {
    logger.warn("Failing over to fallback provider", { from: this.activeEndpoint.name, to: endpoint.name });
    this.activeEndpoint = endpoint;
    this.status = ProviderStatus.Connected;
    this.health.lastConnectedAt = new Date();
    this.reconnectAttempts = 0;
    return this.fetchWithTimeout(endpoint, path);
  }

  private ensureConnected(): void {
    if (this.status === ProviderStatus.Failed) {
      throw new Error(`Provider ${this.activeEndpoint.name} is in failed state. Manual intervention required.`);
    }
    if (!this.isConnected()) {
      this.status = ProviderStatus.Connecting;
      this.attemptConnect();
    }
  }

  private attemptConnect(): void {
    if (this.reconnectAttempts >= this.config.reconnect.maxRetries) {
      this.status = ProviderStatus.Failed;
      logger.error("Provider failed after maximum retries", {
        name: this.activeEndpoint.name,
        attempts: this.reconnectAttempts,
      });
      return;
    }

    this.status = ProviderStatus.Reconnecting;
    this.reconnectAttempts++;
    const delay = Math.min(
      this.config.reconnect.initialDelayMs * Math.pow(this.config.reconnect.backoffMultiplier, this.reconnectAttempts - 1),
      this.config.reconnect.maxDelayMs
    );

    logger.info("Attempting provider reconnect", {
      name: this.activeEndpoint.name,
      attempt: this.reconnectAttempts,
      maxRetries: this.config.reconnect.maxRetries,
      delayMs: delay,
    });

    this.reconnectTimer = setTimeout(() => {
      this.status = ProviderStatus.Connecting;
      // Connection would be validated here in production
      this.status = ProviderStatus.Connected;
      this.health.lastConnectedAt = new Date();
      this.health.connected = true;
      this.consecutiveFailures = 0;
      this.reconnectAttempts = 0;
      logger.info("Provider reconnected", { name: this.activeEndpoint.name });
    }, delay);
  }

  private recordRequest(): void {
    const now = Date.now();
    this.requestTimestamps.push(now);
    this.requestTimestamps = this.requestTimestamps.filter((ts) => now - ts < 60000);
  }

  private refillTokenBucket(): void {
    const now = Date.now();
    const elapsed = now - this.tokenBucket.lastRefill;
    const tokensToAdd = (elapsed / 1000) * this.config.rateLimit.maxRequestsPerSecond;
    this.tokenBucket.tokens = Math.min(this.config.rateLimit.maxRequestsPerSecond, this.tokenBucket.tokens + tokensToAdd);
    this.tokenBucket.lastRefill = now;
  }

  private checkRateLimit(): boolean {
    this.refillTokenBucket();
    if (this.tokenBucket.tokens < 1) {
      logger.warn("Rate limit reached, request throttled", {
        name: this.activeEndpoint.name,
        availableTokens: this.tokenBucket.tokens,
      });
      return false;
    }
    this.tokenBucket.tokens -= 1;
    return true;
  }

  private onSuccess(): void {
    this.health.totalRequests++;
    this.consecutiveFailures = 0;
    this.status = ProviderStatus.Connected;
    this.health.lastConnectedAt = new Date();
    this.health.status = ProviderStatus.Connected;
    this.health.connected = true;
  }

  private onFailure(error: string): void {
    this.consecutiveFailures++;
    this.health.totalFailures++;
    this.health.lastFailedAt = new Date();
    this.health.consecutiveFailures = this.consecutiveFailures;
    this.health.status = ProviderStatus.Reconnecting;
    this.health.connected = false;
    logger.error("Provider request failed", {
      name: this.activeEndpoint.name,
      error,
      consecutiveFailures: this.consecutiveFailures,
    });
  }
}
