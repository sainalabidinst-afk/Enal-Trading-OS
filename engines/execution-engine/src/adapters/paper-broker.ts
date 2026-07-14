import { BrokerAdapter, BrokerSubmitResult, BrokerCancelResult, BrokerOrderStatus, Order, BrokerHealth } from "./broker.interface";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "execution-engine:paper-broker" });

interface PaperOrder {
  brokerOrderId: string;
  status: string;
  filledQuantity: number;
  avgFillPrice: number;
  leavesQuantity: number;
  side: string;
  orderType: string;
  price?: number;
  quantity: number;
  symbolId: string;
  portfolioId: string;
  submittedAt: Date;
  fills: Array<{ quantity: number; price: number; timestamp: Date }>;
  metadata: Record<string, unknown>;
}

export class PaperBrokerAdapter implements BrokerAdapter {
  private orders: Map<string, PaperOrder> = new Map();
  private counter = 0;
  private slippageBps = 0;
  private commissionRate = 0;
  private latencyMs = 0;
  private fillProbability = 1;

  constructor(options?: { slippageBps?: number; commissionRate?: number; latencyMs?: number; fillProbability?: number }) {
    this.slippageBps = options?.slippageBps ?? 0;
    this.commissionRate = options?.commissionRate ?? 0;
    this.latencyMs = options?.latencyMs ?? 0;
    this.fillProbability = options?.fillProbability ?? 1;
  }

  async submitOrder(order: Order): Promise<BrokerSubmitResult> {
    await this.simulateLatency();
    const brokerOrderId = this.generateBrokerOrderId();
    const filled = Math.random() < this.fillProbability;
    const fillPrice = this.calculateFillPrice(order);

    const paperOrder: PaperOrder = {
      brokerOrderId,
      status: filled ? "filled" : "accepted",
      filledQuantity: filled ? order.quantity || 0 : 0,
      avgFillPrice: filled ? fillPrice : 0,
      leavesQuantity: filled ? 0 : order.quantity || 0,
      side: order.side,
      orderType: order.orderType,
      price: order.price,
      quantity: order.quantity || 0,
      symbolId: order.symbolId,
      portfolioId: order.portfolioId,
      submittedAt: new Date(),
      fills: filled ? [{ quantity: order.quantity || 0, price: fillPrice, timestamp: new Date() }] : [],
      metadata: { ...order.metadata, paperTrading: true },
    };

    this.orders.set(brokerOrderId, paperOrder);
    logger.info("Paper broker order submitted", {
      brokerOrderId,
      symbolId: order.symbolId,
      side: order.side,
      quantity: order.quantity,
      status: paperOrder.status,
      latencyMs: this.latencyMs,
    });
    return {
      brokerOrderId,
      status: paperOrder.status,
      timestamp: new Date(),
    };
  }

  async cancelOrder(orderId: string, brokerOrderId: string): Promise<BrokerCancelResult> {
    await this.simulateLatency();
    const order = this.orders.get(brokerOrderId);
    if (!order) {
      return { success: false, timestamp: new Date() };
    }
    if (order.status === "filled" || order.status === "cancelled") {
      return { success: false, timestamp: new Date() };
    }
    order.status = "cancelled";
    order.leavesQuantity = 0;
    logger.info("Paper broker order cancelled", { brokerOrderId, orderId });
    return { success: true, timestamp: new Date() };
  }

  async getOrderStatus(orderId: string, brokerOrderId: string): Promise<BrokerOrderStatus> {
    await this.simulateLatency();
    const order = this.orders.get(brokerOrderId);
    if (!order) {
      return {
        status: "unknown",
        filledQuantity: 0,
        avgFillPrice: 0,
        leavesQuantity: 0,
        timestamp: new Date(),
      };
    }
    return {
      status: order.status,
      filledQuantity: order.filledQuantity,
      avgFillPrice: order.avgFillPrice,
      leavesQuantity: order.leavesQuantity,
      brokerOrderId: order.brokerOrderId,
      timestamp: new Date(),
    };
  }

  getOrders(): Map<string, PaperOrder> {
    return this.orders;
  }

  getHealth(): BrokerHealth {
    return {
      connected: true,
      latencyMs: this.latencyMs,
      totalOrders: this.orders.size,
      totalFills: Array.from(this.orders.values()).filter((o) => o.status === "filled").length,
      lastOrderAt: this.orders.size > 0 ? new Date() : undefined,
      errors: [],
    };
  }

  private generateBrokerOrderId(): string {
    return `paper-${++this.counter}-${Date.now()}`;
  }

  private async simulateLatency(): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
  }

  private calculateFillPrice(order: Order): number {
    if (!order.price) return 0;
    const slippage = order.price * (this.slippageBps / 10000);
    return order.side === "buy" ? order.price + slippage : order.price - slippage;
  }
}
