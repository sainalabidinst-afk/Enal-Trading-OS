import { BrokerAdapter, BrokerSubmitResult, BrokerCancelResult, BrokerOrderStatus, Order, BrokerHealth } from "./broker.interface";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "execution-engine:sandbox-broker" });

interface SandboxOrder {
  brokerOrderId: string;
  status: string;
  filledQuantity: number;
  avgFillPrice: number;
  leavesQuantity: number;
  side: string;
  orderType: string;
  limitPrice?: number;
  quantity: number;
  symbolId: string;
  portfolioId: string;
  submittedAt: Date;
  fills: Array<{ quantity: number; price: number; timestamp: Date }>;
  metadata: Record<string, unknown>;
}

export class SandboxBrokerAdapter implements BrokerAdapter {
  private orders: Map<string, SandboxOrder> = new Map();
  private counter = 0;
  private latencyMs = 50;
  private fillDelayMs = 0;
  private partialFillEnabled = true;
  private rejectProbability = 0;
  private currentPrices: Map<string, number> = new Map();
  private connected = true;
  private rateLimitCount = 0;
  private rateLimitWindowStart = Date.now();
  private rateLimitMax = 100;
  private rateLimitWindowMs = 1000;

  constructor(options?: { latencyMs?: number; fillDelayMs?: number; partialFillEnabled?: boolean; rejectProbability?: number }) {
    this.latencyMs = options?.latencyMs ?? 50;
    this.fillDelayMs = options?.fillDelayMs ?? 0;
    this.partialFillEnabled = options?.partialFillEnabled ?? true;
    this.rejectProbability = options?.rejectProbability ?? 0;
  }

  setCurrentPrice(symbolId: string, price: number): void {
    this.currentPrices.set(symbolId, price);
  }

  disconnect(): void {
    this.connected = false;
    logger.warn("Sandbox broker disconnected");
  }

  reconnect(): void {
    this.connected = true;
    this.rateLimitCount = 0;
    this.rateLimitWindowStart = Date.now();
    logger.info("Sandbox broker reconnected");
  }

  isConnected(): boolean {
    return this.connected;
  }

  private checkRateLimit(): boolean {
    const now = Date.now();
    if (now - this.rateLimitWindowStart > this.rateLimitWindowMs) {
      this.rateLimitCount = 0;
      this.rateLimitWindowStart = now;
    }
    if (this.rateLimitCount >= this.rateLimitMax) {
      return false;
    }
    this.rateLimitCount++;
    return true;
  }

  async submitOrder(order: Order): Promise<BrokerSubmitResult> {
    if (!this.connected) {
      throw new Error("Broker disconnected");
    }
    if (!this.checkRateLimit()) {
      throw new Error("Rate limit exceeded");
    }
    await this.simulateLatency();
    const brokerOrderId = this.generateBrokerOrderId();
    const currentPrice = this.currentPrices.get(order.symbolId) || order.price || 100;
    const shouldReject = Math.random() < this.rejectProbability;
    const shouldPartialFill = this.partialFillEnabled && Math.random() < 0.3 && (order.orderType === "limit" || order.orderType === "market");

    if (shouldReject) {
      const orderEntry: SandboxOrder = {
        brokerOrderId,
        status: "rejected",
        filledQuantity: 0,
        avgFillPrice: 0,
        leavesQuantity: 0,
        side: order.side,
        orderType: order.orderType || "limit",
        limitPrice: order.price,
        quantity: order.quantity || 0,
        symbolId: order.symbolId,
        portfolioId: order.portfolioId,
        submittedAt: new Date(),
        fills: [],
        metadata: { ...order.metadata, sandbox: true, rejectReason: "Insufficient margin" },
      };
      this.orders.set(brokerOrderId, orderEntry);
      logger.warn("Sandbox broker order rejected", { brokerOrderId, symbolId: order.symbolId, side: order.side });
      return {
        brokerOrderId,
        status: "rejected",
        timestamp: new Date(),
      };
    }

    let filledQuantity = 0;
    let avgFillPrice = 0;
    const fills: Array<{ quantity: number; price: number; timestamp: Date }> = [];

    if (shouldPartialFill) {
      const partialRatio = 0.3 + Math.random() * 0.4;
      const partialQty = Math.floor((order.quantity || 0) * partialRatio);
      const partialPrice = this.calculateFillPrice(order, currentPrice);
      filledQuantity = partialQty;
      avgFillPrice = partialPrice;
      fills.push({ quantity: partialQty, price: partialPrice, timestamp: new Date() });
      await this.simulateFillDelay();
    } else {
      filledQuantity = order.quantity || 0;
      avgFillPrice = this.calculateFillPrice(order, currentPrice);
      fills.push({ quantity: filledQuantity, price: avgFillPrice, timestamp: new Date() });
      await this.simulateFillDelay();
    }

    const orderEntry: SandboxOrder = {
      brokerOrderId,
      status: filledQuantity >= (order.quantity || 0) ? "filled" : "partially_filled",
      filledQuantity,
      avgFillPrice,
      leavesQuantity: (order.quantity || 0) - filledQuantity,
      side: order.side,
      orderType: order.orderType || "limit",
      limitPrice: order.price,
      quantity: order.quantity || 0,
      symbolId: order.symbolId,
      portfolioId: order.portfolioId,
      submittedAt: new Date(),
      fills,
      metadata: { ...order.metadata, sandbox: true },
    };

    this.orders.set(brokerOrderId, orderEntry);
    logger.info("Sandbox broker order submitted", {
      brokerOrderId,
      symbolId: order.symbolId,
      side: order.side,
      quantity: order.quantity,
      filledQuantity,
      status: orderEntry.status,
      latencyMs: this.latencyMs,
    });
    return {
      brokerOrderId,
      status: orderEntry.status,
      timestamp: new Date(),
    };
  }

  async cancelOrder(orderId: string, brokerOrderId: string): Promise<BrokerCancelResult> {
    await this.simulateLatency();
    const order = this.orders.get(brokerOrderId);
    if (!order || order.status === "filled" || order.status === "cancelled" || order.status === "rejected") {
      return { success: false, timestamp: new Date() };
    }
    order.status = "cancelled";
    order.leavesQuantity = 0;
    logger.info("Sandbox broker order cancelled", { brokerOrderId, orderId });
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

  getOrders(): Map<string, SandboxOrder> {
    return this.orders;
  }

  getHealth(): BrokerHealth {
    return {
      connected: this.connected,
      latencyMs: this.latencyMs,
      totalOrders: this.orders.size,
      totalFills: Array.from(this.orders.values()).filter((o) => o.status === "filled").length,
      lastOrderAt: this.orders.size > 0 ? new Date() : undefined,
      errors: this.connected ? [] : ["Broker disconnected"],
    };
  }

  private generateBrokerOrderId(): string {
    return `sandbox-${++this.counter}-${Date.now()}`;
  }

  private async simulateLatency(): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
  }

  private async simulateFillDelay(): Promise<void> {
    if (this.fillDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.fillDelayMs));
    }
  }

  private calculateFillPrice(order: Order, currentPrice: number): number {
    if (order.orderType === "limit" && order.limitPrice) {
      return order.limitPrice;
    }
    if (order.orderType === "limit" && order.price) {
      return order.price;
    }
    const spreadBps = 5;
    const spread = currentPrice * (spreadBps / 10000);
    return order.side === "buy" ? currentPrice + spread : currentPrice - spread;
  }
}
