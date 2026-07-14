import { RiskAlert } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "risk-engine:alert-service" });

export class AlertService {
  private alerts: RiskAlert[] = [];
  private counter = 0;

  constructor(private eventBus: EventBus) {}

  createAlert(type: "approached" | "breached", limitType: string, message: string, portfolioId?: string): RiskAlert {
    const now = new Date();
    const alert: RiskAlert = {
      id: `alert-${++this.counter}`,
      type,
      limitType: limitType as any,
      message,
      acknowledged: false,
      timestamp: now,
      metadata: { portfolioId },
    };

    this.alerts.push(alert);

    this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "risk-engine",
      type: type === "breached" ? "risk.limit.breached" : "risk.limit.approached",
      version: "1",
      payload: { alert },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.warn("Risk alert created", { alertId: alert.id, type: alert.type, message, portfolioId });
    return alert;
  }

  getAlerts(portfolioId?: string): RiskAlert[] {
    if (!portfolioId) return this.alerts;
    return this.alerts.filter((a) => a.metadata.portfolioId === portfolioId);
  }

  acknowledgeAlert(alertId: string, userId: string): RiskAlert {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (!alert) throw new Error("Alert not found");
    alert.acknowledged = true;
    alert.acknowledgedBy = userId;
    alert.acknowledgedAt = new Date();
    return alert;
  }
}
