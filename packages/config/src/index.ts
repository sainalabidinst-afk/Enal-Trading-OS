export interface EnvConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  redisUrl?: string;
  logLevel: string;
}

export interface DeploymentProfile {
  name: string;
  databaseUrl: string;
  redisUrl?: string;
  brokerAdapter: "mock" | "paper" | "sandbox" | "live";
  marketDataProvider: "mock" | "production";
  enablePersistence: boolean;
  enableObservability: boolean;
  healthCheckIntervalMs: number;
  gracefulShutdownTimeoutMs: number;
}

export const DEPLOYMENT_PROFILES: Record<string, DeploymentProfile> = {
  development: {
    name: "development",
    databaseUrl: process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading_dev",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
    brokerAdapter: "mock",
    marketDataProvider: "mock",
    enablePersistence: false,
    enableObservability: true,
    healthCheckIntervalMs: 30000,
    gracefulShutdownTimeoutMs: 5000,
  },
  staging: {
    name: "staging",
    databaseUrl: process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading_staging",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
    brokerAdapter: "sandbox",
    marketDataProvider: "production",
    enablePersistence: true,
    enableObservability: true,
    healthCheckIntervalMs: 15000,
    gracefulShutdownTimeoutMs: 10000,
  },
  production: {
    name: "production",
    databaseUrl: process.env.DATABASE_URL || "",
    redisUrl: process.env.REDIS_URL || "",
    brokerAdapter: "sandbox",
    marketDataProvider: "production",
    enablePersistence: true,
    enableObservability: true,
    healthCheckIntervalMs: 10000,
    gracefulShutdownTimeoutMs: 30000,
  },
};

export function loadEnv(): EnvConfig {
  const nodeEnv = process.env.NODE_ENV || "development";
  const port = parseInt(process.env.PORT || "3000", 10);
  const databaseUrl = process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading";
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const logLevel = process.env.LOG_LEVEL || "info";

  return {
    nodeEnv,
    port,
    databaseUrl,
    redisUrl,
    logLevel,
  };
}

export function getDeploymentProfile(env: EnvConfig): DeploymentProfile {
  const profileName = env.nodeEnv === "production" ? "production" : env.nodeEnv === "staging" ? "staging" : "development";
  return DEPLOYMENT_PROFILES[profileName] || DEPLOYMENT_PROFILES.development;
}

export function isProduction(env: EnvConfig): boolean {
  return env.nodeEnv === "production";
}

export function isDevelopment(env: EnvConfig): boolean {
  return env.nodeEnv === "development";
}

export function resolveSecret(name: string, fallback?: string): string | undefined {
  const envKey = name.replace(/[^A-Z0-9_]/gi, "_").toUpperCase();
  const value = process.env[`ENAL_${envKey}`] || process.env[envKey] || fallback;
  if (!value) {
    throw new Error(`Required secret "${name}" is not configured. Set ENV variable: ENAL_${envKey}`);
  }
  return value;
}
