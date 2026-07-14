import { OrderValidationResult, RiskLimit } from "@enaltrading/types";

export class ValidationService {
  validateOrder(
    order: { symbol: string; side: string; quantity: number; estimatedPrice: number },
    limits: RiskLimit[],
    currentExposure: number
  ): OrderValidationResult {
    const warnings: string[] = [];
    const orderValue = order.quantity * order.estimatedPrice;
    let riskScore = 0;

    for (const limit of limits) {
      if (!limit.isActive) continue;

      if (limit.type === "MAX_POSITION_SIZE") {
        if (orderValue > limit.value) {
          return {
            approved: false,
            warnings: [`Order value ${orderValue} exceeds limit ${limit.value}`],
            newExposure: currentExposure + orderValue,
            riskScore: 1,
            reason: "Position size exceeds maximum allowed",
            limit: {
              type: limit.type,
              current: limit.current,
              maxAllowed: limit.value,
              requested: orderValue,
            },
          };
        }
        if (orderValue > limit.value * 0.8) {
          warnings.push(`Order value approaching limit: ${orderValue} / ${limit.value}`);
          riskScore += 0.3;
        }
      }

      if (limit.type === "MAX_EXPOSURE") {
        const newExposure = currentExposure + orderValue;
        if (newExposure > limit.value) {
          return {
            approved: false,
            warnings: [`New exposure ${newExposure} exceeds limit ${limit.value}`],
            newExposure,
            riskScore: 1,
            reason: "Exposure exceeds maximum allowed",
            limit: {
              type: limit.type,
              current: currentExposure,
              maxAllowed: limit.value,
              requested: newExposure,
            },
          };
        }
      }

      if (limit.type === "MAX_DRAWDOWN") {
        const currentDrawdown = limit.current;
        if (currentDrawdown > limit.value) {
          return {
            approved: false,
            warnings: [`Drawdown ${currentDrawdown} exceeds limit ${limit.value}`],
            newExposure: currentExposure,
            riskScore: 1,
            reason: "Drawdown exceeds maximum allowed",
            limit: {
              type: limit.type,
              current: currentDrawdown,
              maxAllowed: limit.value,
              requested: currentDrawdown,
            },
          };
        }
        if (currentDrawdown > limit.value * 0.8) {
          warnings.push(`Drawdown approaching limit: ${currentDrawdown} / ${limit.value}`);
          riskScore += 0.3;
        }
      }

      if (limit.type === "DAILY_LOSS") {
        const dailyLoss = limit.current;
        if (dailyLoss > limit.value) {
          return {
            approved: false,
            warnings: [`Daily loss ${dailyLoss} exceeds limit ${limit.value}`],
            newExposure: currentExposure,
            riskScore: 1,
            reason: "Daily loss exceeds maximum allowed",
            limit: {
              type: limit.type,
              current: dailyLoss,
              maxAllowed: limit.value,
              requested: dailyLoss,
            },
          };
        }
        if (dailyLoss > limit.value * 0.8) {
          warnings.push(`Daily loss approaching limit: ${dailyLoss} / ${limit.value}`);
          riskScore += 0.3;
        }
      }
    }

    return {
      approved: true,
      warnings,
      newExposure: currentExposure + orderValue,
      riskScore: Math.min(riskScore, 1),
    };
  }
}
