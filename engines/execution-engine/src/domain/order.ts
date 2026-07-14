import { Order, OrderStatus, AuditTrailEntry } from "@enaltrading/types";

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_new: ["new", "rejected", "cancelled"],
  new: ["partially_filled", "filled", "cancelled", "expired"],
  partially_filled: ["partially_filled", "filled", "cancelled", "expired"],
  filled: [],
  cancelled: [],
  rejected: [],
  expired: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export function transition(order: Order, to: OrderStatus, reason?: string): Order {
  if (!canTransition(order.status, to)) {
    throw new Error(`Cannot transition order from ${order.status} to ${to}`);
  }

  const now = new Date();
  const entry: AuditTrailEntry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    orderId: order.id,
    fromStatus: order.status,
    toStatus: to,
    timestamp: now,
    reason,
    metadata: {},
  };

  return {
    ...order,
    status: to,
    updatedAt: now,
    auditTrail: [...(order.auditTrail || []), entry],
  };
}
