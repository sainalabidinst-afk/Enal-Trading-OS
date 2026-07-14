import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schemas";
import { ExecutionRepository } from "./repositories/execution-repository";
import { PortfolioRepository } from "./repositories/portfolio-repository";
import { RiskRepository } from "./repositories/risk-repository";
import { MarketRepository } from "./repositories/market-repository";
import { AutomationRepository } from "./repositories/automation-repository";
import { OrchestratorRepository } from "./repositories/orchestrator-repository";

export type Database = ReturnType<typeof drizzle>;

export interface DatabaseConfig {
  url: string;
  maxConnections?: number;
}

export interface DatabaseConnection {
  db: Database;
  execution: ExecutionRepository;
  portfolio: PortfolioRepository;
  risk: RiskRepository;
  market: MarketRepository;
  automation: AutomationRepository;
  orchestrator: OrchestratorRepository;
}

export function createDatabase(config: DatabaseConfig): DatabaseConnection {
  const pool = new Pool({
    connectionString: config.url,
    max: config.maxConnections || 10,
  });

  const db = drizzle(pool, { schema }) as Database;
  return {
    db,
    execution: new ExecutionRepository(db),
    portfolio: new PortfolioRepository(db),
    risk: new RiskRepository(db),
    market: new MarketRepository(db),
    automation: new AutomationRepository(db),
    orchestrator: new OrchestratorRepository(db),
  };
}

export async function createClient(url: string) {
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

export { schema };
