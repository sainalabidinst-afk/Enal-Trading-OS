import { BrokerAdapter, BrokerSubmitResult, BrokerCancelResult, BrokerOrderStatus, BrokerHealth } from "./broker.interface";

export class MockBrokerAdapter implements BrokerAdapter {
  private orders: Map<
    string,
    {
      status: string;
      filledQuantity: number;
      avgFillPrice: number;
      leavesQuantity: number;
      brokerOrderId: string;
    }
  > = new Map();
  private totalOrders = 0;
  private totalFills = 0;
  private lastOrderAt?: Date;
  private errors: string[] = [];

  async submitOrder(order: any): Promise<BrokerSubmitResult> {
    const id = order.id || `order-${Date.now()}`;
    const brokerOrderId = `broker-${id}`;
    this.orders.set(id, {
      status: "accepted",
      filledQuantity: 0,
      avgFillPrice: 0,
      leavesQuantity: order.quantity || 0,
      brokerOrderId,
    });
    this.totalOrders++;
    this.lastOrderAt = new Date();
    return {
      brokerOrderId,
      status: "accepted",
      timestamp: new Date(),
    };
  }

  async cancelOrder(orderId: string, _brokerOrderId: string): Promise<BrokerCancelResult> {
    const entry = this.orders.get(orderId);
    if (entry) {
      entry.status = "cancelled";
    }
    return { success: true, timestamp: new Date() };
  }

  async getOrderStatus(orderId: string, _brokerOrderId: string): Promise<BrokerOrderStatus> {
    const entry = this.orders.get(orderId);
    if (!entry) {
      return {
        status: "unknown",
        filledQuantity: 0,
        avgFillPrice: 0,
        leavesQuantity: 0,
        timestamp: new Date(),
      };
    }
    return {
      status: entry.status,
      filledQuantity: entry.filledQuantity,
      avgFillPrice: entry.avgFillPrice,
      leavesQuantity: entry.leavesQuantity,
      brokerOrderId: entry.brokerOrderId,
      timestamp: new Date(),
    };
  }

  getHealth(): BrokerHealth {
    return {
      connected: true,
      latencyMs: 0,
      totalOrders: this.totalOrders,
      totalFills: this.totalFills,
      lastOrderAt: this.lastOrderAt,
      errors: this.errors,
    };
  }
}
