import { RiskLimit } from "@enaltrading/types";

export function createRiskLimit(overrides?: Partial<RiskLimit>): RiskLimit {
  const now = new Date();
  return {
    id: "risk-limit-123",
    type: "MAX_POSITION_SIZE",
    scope: "global",
    value: 100000,
    current: 0,
    effectiveFrom: now,
    isActive: true,
    metadata: {},
    ...overrides,
  };
}
