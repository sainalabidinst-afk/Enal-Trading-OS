import { ApiClient } from "./client";
import { DashboardApi } from "./dashboard";
import { MarketApi } from "./market";
import { PortfolioApi } from "./portfolio";
import { TradingApi } from "./trading";
import { RiskApi } from "./risk";
import { AutomationApi } from "./automation";
import { AIApi } from "./ai";

export class EnaltradingSDK {
  public readonly dashboard: DashboardApi;
  public readonly market: MarketApi;
  public readonly portfolio: PortfolioApi;
  public readonly trading: TradingApi;
  public readonly risk: RiskApi;
  public readonly automation: AutomationApi;
  public readonly ai: AIApi;

  constructor(baseUrl: string) {
    const client = new ApiClient(baseUrl);
    this.dashboard = new DashboardApi(client);
    this.market = new MarketApi(client);
    this.portfolio = new PortfolioApi(client);
    this.trading = new TradingApi(client);
    this.risk = new RiskApi(client);
    this.automation = new AutomationApi(client);
    this.ai = new AIApi(client);
  }
}

export { ApiClient } from "./client";
export * from "./types";
