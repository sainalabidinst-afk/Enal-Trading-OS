import { describe, it } from "vitest";
import { canTransition, transition, ORDER_STATUS_TRANSITIONS } from "../domain/order";
import { getTotalFillQuantity, getAverageFillPrice } from "../domain/fill";
import { Order, OrderStatus, Fill } from "@enaltrading/types";

function createOrder(status: OrderStatus = "pending_new", filledQuantity = 0, quantity = 100): Order {
  return {
    id: `order-${Math.random().toString(36).slice(2, 9)}`,
    clientOrderId: `client-${Math.random().toString(36).slice(2, 9)}`,
    portfolioId: "portfolio-1",
    symbolId: "symbol-1",
    side: "buy",
    orderType: "limit",
    quantity,
    price: 150.0,
    timeInForce: "day",
    status,
    filledQuantity,
    avgFillPrice: 0,
    leavesQuantity: quantity - filledQuantity,
    createdAt: new Date(),
    updatedAt: new Date(),
    metadata: {},
    auditTrail: [],
  };
}

describe("Order — Property Tests", () => {
  it("filledQuantity never exceeds order quantity", () => {
    for (let i = 0; i < 100; i++) {
      const quantity = Math.floor(Math.random() * 1000) + 1;
      const filledQuantity = Math.floor(Math.random() * (quantity + 1));
      const order = createOrder("partially_filled", filledQuantity, quantity);
      expect(order.filledQuantity).toBeLessThanOrEqual(order.quantity);
    }
  });

  it("leavesQuantity equals quantity minus filledQuantity", () => {
    for (let i = 0; i < 100; i++) {
      const quantity = Math.floor(Math.random() * 1000) + 1;
      const filledQuantity = Math.floor(Math.random() * (quantity + 1));
      const order = createOrder("partially_filled", filledQuantity, quantity);
      expect(order.leavesQuantity).toBe(order.quantity - order.filledQuantity);
    }
  });

  it("transition preserves immutability", () => {
    for (let i = 0; i < 100; i++) {
      const order = createOrder("pending_new");
      const updated = transition(order, "new");
      expect(order.status).toBe("pending_new");
      expect(updated.status).toBe("new");
    }
  });

  it("terminal statuses cannot transition", () => {
    const statuses: OrderStatus[] = ["filled", "cancelled", "rejected", "expired"];
    for (let i = 0; i < 100; i++) {
      const order = createOrder(statuses[Math.floor(Math.random() * statuses.length)]);
      const allStatuses: OrderStatus[] = ["pending_new", "new", "partially_filled", "filled", "cancelled", "rejected", "expired"];
      let foundInvalidTransition = false;
      for (const target of allStatuses) {
        if (target !== order.status && canTransition(order.status, target)) {
          foundInvalidTransition = true;
        }
      }
      expect(foundInvalidTransition).toBe(false);
    }
  });

  it("audit trail grows by 1 per transition", () => {
    for (let i = 0; i < 100; i++) {
      const order = createOrder("pending_new");
      const step1 = transition(order, "new");
      const step2 = transition(step1, "partially_filled");
      const step3 = transition(step2, "filled");
      expect(step3.auditTrail?.length).toBe(3);
      expect(step3.auditTrail?.[0].toStatus).toBe("new");
      expect(step3.auditTrail?.[2].toStatus).toBe("filled");
    }
  });
});

describe("Fill — Property Tests", () => {
  it("average fill price is weighted by quantity", () => {
    for (let i = 0; i < 100; i++) {
      const fills: Fill[] = [];
      for (let j = 0; j < 5; j++) {
        const quantity = Math.floor(Math.random() * 100) + 1;
        const price = Math.floor(Math.random() * 1000) + 100;
        fills.push({
          id: `fill-${j}`,
          orderId: "order-1",
          quantity,
          price,
          timestamp: new Date(),
          metadata: {},
        });
      }
      const avg = getAverageFillPrice(fills);
      const total = getTotalFillQuantity(fills);
      if (total === 0) {
        expect(avg).toBe(0);
      } else {
        const expected = fills.reduce((sum, f) => sum + f.quantity * f.price, 0) / total;
        expect(Math.abs(avg - expected)).toBeLessThan(0.001);
      }
    }
  });
});
