import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";
import { PortfolioService } from "./portfolio-service";
import { PositionService } from "./position-service";
import { PnLService } from "./pnl-service";
import { AllocationService } from "./allocation-service";
import { MetricsService } from "./metrics-service";

const logger = createLogger({ name: "portfolio-engine" });

export class PortfolioEngine {
  private name = "portfolio";
  private version = "1.0.0";
  private portfolioService: PortfolioService;
  private positionService: PositionService;
  private pnlService: PnLService;
  private allocationService: AllocationService;
  private metricsService: MetricsService;

  constructor(private eventBus: EventBus) {
    this.portfolioService = new PortfolioService(eventBus);
    this.positionService = new PositionService(eventBus);
    this.pnlService = new PnLService(eventBus);
    this.allocationService = new AllocationService();
    this.metricsService = new MetricsService();
  }

  async initialize(): Promise<void> {
    logger.info("Initializing Portfolio Engine", { version: this.version });
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async createPortfolio(input: any): Promise<any> {
    return this.portfolioService.createPortfolio(input);
  }

  async getPortfolio(portfolioId: string): Promise<any> {
    return this.portfolioService.getPortfolio(portfolioId);
  }

  async listPortfolios(ownerId: string): Promise<any[]> {
    return this.portfolioService.listPortfolios(ownerId);
  }

  async openPosition(input: any): Promise<any> {
    return this.positionService.openPosition(input);
  }

  async closePosition(positionId: string, closePrice: number): Promise<any> {
    return this.positionService.closePosition(positionId, closePrice);
  }

  async getPosition(positionId: string): Promise<any> {
    return this.positionService.getPosition(positionId);
  }

  async listPositions(portfolioId: string): Promise<any[]> {
    return this.positionService.listPositions(portfolioId);
  }

  async getSummary(portfolioId: string): Promise<any> {
    const portfolio = await this.portfolioService.getPortfolio(portfolioId);
    const positions = await this.positionService.listOpenPositions(portfolioId);
    return this.pnlService.calculateSummary(portfolioId, positions, portfolio.cash);
  }

  async getPnL(params: any): Promise<any> {
    const portfolioId = params.portfolioId as string;
    const period = params.period as string | undefined;
    return this.pnlService.getHistory(portfolioId, period);
  }

  async getAllocation(portfolioId: string): Promise<any> {
    const positions = await this.positionService.listOpenPositions(portfolioId);
    return this.allocationService.getAllocation(positions);
  }

  async getMetrics(params: any): Promise<any> {
    const portfolioId = params.portfolioId as string;
    const period = params.period as string | undefined;
    const history = this.pnlService.getHistory(portfolioId, period);
    return this.metricsService.calculateMetrics(history);
  }

  async recordPnL(portfolioId: string): Promise<any> {
    const positions = await this.positionService.listOpenPositions(portfolioId);
    const portfolio = await this.portfolioService.getPortfolio(portfolioId);
    const summary = this.pnlService.calculateSummary(portfolioId, positions, portfolio.cash);
    const entry = this.pnlService.recordPnL(portfolioId, positions);
    return { summary, entry };
  }
}
