import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";
import { RiskLimitService } from "./limit-service";
import { ExposureService } from "./exposure-service";
import { ValidationService } from "./validation-service";
import { AlertService } from "./alert-service";

const logger = createLogger({ name: "risk-engine" });

export class RiskEngine {
  private name = "risk";
  private version = "1.0.0";
  private limitService: RiskLimitService;
  private exposureService: ExposureService;
  private validationService: ValidationService;
  private alertService: AlertService;

  constructor(private eventBus: EventBus) {
    this.limitService = new RiskLimitService(eventBus);
    this.exposureService = new ExposureService();
    this.validationService = new ValidationService();
    this.alertService = new AlertService(eventBus);
  }

  async initialize(): Promise<void> {
    logger.info("Initializing Risk Engine", { version: this.version });
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async validateOrder(params: any): Promise<any> {
    const order = {
      symbol: params.symbol,
      side: params.side,
      quantity: params.quantity,
      estimatedPrice: params.estimatedPrice,
    };
    const limits = this.limitService.getLimits();
    const currentExposure = 0;
    const result = this.validationService.validateOrder(order, limits, currentExposure);
    const portfolioId = params.portfolioId;

    if (!result.approved && result.limit) {
      this.alertService.createAlert(
        "breached",
        result.limit.type,
        result.reason || "Risk limit breached",
        portfolioId
      );
    } else if (result.warnings.length > 0) {
      this.alertService.createAlert(
        "approached",
        "MAX_POSITION_SIZE",
        result.warnings[0],
        portfolioId
      );
    }

    return result;
  }

  async setLimit(params: any): Promise<any> {
    return this.limitService.setLimit(params);
  }

  async getLimit(limitId: string): Promise<any> {
    return this.limitService.getLimit(limitId);
  }

  async listLimits(portfolioId?: string): Promise<any[]> {
    return this.limitService.listLimits(portfolioId);
  }

  async getExposure(params: any): Promise<any> {
    const portfolioId = params.portfolioId as string;
    return this.exposureService.getExposure(portfolioId);
  }

  async recordExposure(portfolioId: string, exposures: any[]): Promise<void> {
    this.exposureService.recordExposure(portfolioId, exposures);
  }

  async getAlerts(portfolioId?: string): Promise<any[]> {
    return this.alertService.getAlerts(portfolioId);
  }

  async acknowledgeAlert(alertId: string, userId: string): Promise<any> {
    return this.alertService.acknowledgeAlert(alertId, userId);
  }

  async getReport(portfolioId?: string): Promise<any> {
    const limits = this.limitService.getLimits();
    const [alerts, exposure] = await Promise.all([
      this.getAlerts(portfolioId),
      this.getExposure({ portfolioId: portfolioId || "" }),
    ]);

    return {
      totalValue: 0,
      totalExposure: exposure.totalExposure,
      exposurePercent: 0,
      activeLimits: limits.filter((l) => l.isActive).length,
      breachedLimits: alerts.filter((a) => a.type === "breached").length,
      alerts,
      generatedAt: new Date(),
    };
  }
}
