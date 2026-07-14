export interface MarketDataProvider {
  name: string;
  fetchSymbols(): Promise<any[]>;
  fetchOHLC(symbolId: string, timeframe: string, from?: Date, to?: Date): Promise<any[]>;
  fetchTicks(symbolId: string, from?: Date, to?: Date): Promise<any[]>;
  fetchOrderBook(symbolId: string): Promise<any>;
  isConnected(): boolean;
}

export interface ProviderConfig {
  primary: ProviderEndpoint;
  fallback?: ProviderEndpoint;
  reconnect: ReconnectConfig;
  rateLimit: RateLimitConfig;
}

export interface ProviderEndpoint {
  name: string;
  baseUrl: string;
  apiKey?: string;
  secret?: string;
  timeoutMs: number;
}

export interface ReconnectConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

export interface RateLimitConfig {
  maxRequestsPerSecond: number;
  maxRequestsPerMinute: number;
}

export enum ProviderStatus {
  Disconnected = "disconnected",
  Connecting = "connecting",
  Connected = "connected",
  Reconnecting = "reconnecting",
  Failed = "failed",
}

export interface ProviderHealth {
  status: ProviderStatus;
  consecutiveFailures: number;
  lastConnectedAt?: Date;
  lastFailedAt?: Date;
  totalRequests: number;
  totalFailures: number;
  connected: boolean;
}

export interface HistoricalDataRange {
  from: Date;
  to: Date;
  symbolIds: string[];
  timeframe: string;
}

export interface BackfillResult {
  symbolId: string;
  timeframe: string;
  candlesImported: number;
  ticksImported: number;
  durationMs: number;
}
