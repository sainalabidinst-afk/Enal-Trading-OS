import { describe, it, expect } from "vitest";
import { canTransition, transition, ORDER_STATUS_TRANSITIONS } from "../domain/order";
import { Order, OrderStatus, AuditTrailEntry } from "@enaltrading/types";

function createOrder(status: OrderStatus = "pending_new", auditTrail: AuditTrailEntry[] = []): Order {
  return {
    id: "order-1",
    clientOrderId: "client-1",
    portfolioId: "portfolio-1",
    symbolId: "symbol-1",
    side: "buy",
    orderType: "limit",
    quantity: 100,
    price: 150.0,
    timeInForce: "day",
    status,
    filledQuantity: 0,
    avgFillPrice: 0,
    leavesQuantity: 100,
    createdAt: new Date(),
    updatedAt: new Date(),
    metadata: {},
    auditTrail,
  };
}

describe("ORDER_STATUS_TRANSITIONS", () => {
  it("should define transitions for all terminal statuses as empty", () => {
    expect(ORDER_STATUS_TRANSITIONS.filled).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.cancelled).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.rejected).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.expired).toEqual([]);
  });

  it("should allow pending_new to transition to new, rejected, cancelled", () => {
    expect(ORDER_STATUS_TRANSITIONS.pending_new).toEqual(
      expect.arrayContaining(["new", "rejected", "cancelled"])
    );
  });

  it("should allow new to transition to partially_filled, filled, cancelled, expired", () => {
    expect(ORDER_STATUS_TRANSITIONS.new).toEqual(
      expect.arrayContaining(["partially_filled", "filled", "cancelled", "expired"])
    );
  });

  it("should allow partially_filled to transition to filled, cancelled, expired", () => {
    expect(ORDER_STATUS_TRANSITIONS.partially_filled).toEqual(
      expect.arrayContaining(["filled", "cancelled", "expired"])
    );
  });
});

describe("canTransition", () => {
  it("should allow valid transitions", () => {
    expect(canTransition("pending_new", "new")).toBe(true);
    expect(canTransition("pending_new", "rejected")).toBe(true);
    expect(canTransition("pending_new", "cancelled")).toBe(true);
    expect(canTransition("new", "partially_filled")).toBe(true);
    expect(canTransition("new", "filled")).toBe(true);
    expect(canTransition("new", "cancelled")).toBe(true);
    expect(canTransition("new", "expired")).toBe(true);
    expect(canTransition("partially_filled", "filled")).toBe(true);
    expect(canTransition("partially_filled", "cancelled")).toBe(true);
    expect(canTransition("partially_filled", "expired")).toBe(true);
  });

  it("should reject invalid transitions", () => {
    expect(canTransition("filled", "cancelled")).toBe(false);
    expect(canTransition("cancelled", "new")).toBe(false);
    expect(canTransition("rejected", "new")).toBe(false);
    expect(canTransition("expired", "new")).toBe(false);
    expect(canTransition("pending_new", "filled")).toBe(false);
    expect(canTransition("pending_new", "partially_filled")).toBe(false);
  });
});

describe("transition", () => {
  it("should update order status and timestamp", () => {
    const order = createOrder("pending_new");
    const updated = transition(order, "new");

    expect(updated.status).toBe("new");
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(order.updatedAt.getTime());
    expect(updated.id).toBe(order.id);
  });

  it("should append audit trail entry", () => {
    const order = createOrder("pending_new");
    const updated = transition(order, "new", "Validated");

    expect(updated.auditTrail?.length).toBe(1);
    expect(updated.auditTrail?.[0]).toMatchObject({
      orderId: "order-1",
      fromStatus: "pending_new",
      toStatus: "new",
      reason: "Validated",
    });
  });

  it("should not mutate the original order", () => {
    const order = createOrder("pending_new");
    const updated = transition(order, "new");

    expect(order.status).toBe("pending_new");
    expect(updated.status).toBe("new");
  });

  it("should throw on invalid transition", () => {
    const order = createOrder("filled");
    expect(() => transition(order, "cancelled")).toThrow("Cannot transition order from filled to cancelled");
  });

  it("should chain transitions correctly", () => {
    const order = createOrder("pending_new");
    const step1 = transition(order, "new");
    const step2 = transition(step1, "partially_filled", "Partial fill");
    const step3 = transition(step2, "filled", "Full fill");

    expect(step3.status).toBe("filled");
    expect(step3.auditTrail?.length).toBe(3);
    expect(step3.auditTrail?.[0].toStatus).toBe("new");
    expect(step3.auditTrail?.[1].toStatus).toBe("partially_filled");
    expect(step3.auditTrail?.[2].toStatus).toBe("filled");
  });

  it("should preserve order properties through transition", () => {
    const order = createOrder("pending_new");
    const updated = transition(order, "new", "Reason");

    expect(updated.id).toBe(order.id);
    expect(updated.quantity).toBe(order.quantity);
    expect(updated.price).toBe(order.price);
    expect(updated.portfolioId).toBe(order.portfolioId);
  });
});
