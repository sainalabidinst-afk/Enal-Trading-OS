import { createLogger } from "@enaltrading/logger";
import { Order, Fill, ExecutionEvent, ExecutionEventType, OrderStatus } from "@enaltrading/types";
import { BrokerAdapter, BrokerSubmitResult, BrokerCancelResult, BrokerOrderStatus } from "./adapters/broker.interface";
import { MockBrokerAdapter } from "./adapters/mock-broker";
import { canTransition, transition } from "./domain/order";
import { getTotalFillQuantity, getAverageFillPrice } from "./domain/fill";
import { DatabaseConnection } from "@enaltrading/database";

const logger = createLogger({ name: "execution-engine" });

type EventHandler = (event: ExecutionEvent) => void;

export class ExecutionEngine {
  private name = "execution";
  private version = "1.0.0";
  private adapter: BrokerAdapter;
  private orders: Map<string, Order> = new Map();
  private fills: Map<string, Fill[]> = new Map();
  private counter = 0;
  private eventHandlers: EventHandler[] = [];
  private idempotencyIndex: Map<string, string> = new Map();
  private db?: DatabaseConnection;

  constructor(adapter?: BrokerAdapter, db?: DatabaseConnection) {
    this.adapter = adapter || new MockBrokerAdapter();
    this.db = db;
  }

  onEvent(handler: EventHandler): () => void {
    this.eventHandlers.push(handler);
    return () => {
      this.eventHandlers = this.eventHandlers.filter((h) => h !== handler);
    };
  }

  private emit(type: ExecutionEventType, order: Order, payload: Record<string, unknown> = {}): void {
    const contextMetadata = (order.metadata || {}) as Record<string, unknown>;
    const event: ExecutionEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      source: this.name,
      type,
      version: this.version,
      payload: { orderId: order.id, ...payload },
      metadata: {
        traceId: (contextMetadata.traceId as string | undefined) || order.id,
        correlationId: order.correlationId,
        idempotencyKey: order.idempotencyKey || (contextMetadata.idempotencyKey as string | undefined),
        strategyId: contextMetadata.strategyId as string | undefined,
        workflowId: contextMetadata.workflowId as string | undefined,
        taskId: contextMetadata.taskId as string | undefined,
        userId: contextMetadata.userId as string | undefined,
        sessionId: contextMetadata.sessionId as string | undefined,
        initiatedBy: contextMetadata.initiatedBy as string | undefined,
      },
    };
    for (const handler of this.eventHandlers) {
      try {
        handler(event);
      } catch (error) {
        logger.error("Event handler failed", { error, eventId: event.id });
      }
    }
  }

  async initialize(): Promise<void> {
    logger.info("Initializing Execution Engine", { version: this.version });
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async placeOrder(params: Partial<Order>): Promise<Order> {
    const idempotencyKey = params.idempotencyKey;
    if (idempotencyKey) {
      const existingOrderId = this.idempotencyIndex.get(idempotencyKey);
      if (existingOrderId) {
        const existing = this.orders.get(existingOrderId);
        if (existing) {
          logger.info("Returning existing order from idempotency key", { idempotencyKey, orderId: existing.id });
          return existing;
        }
      }
    }

    const now = new Date();
    let order: Order = {
      id: `order-${++this.counter}`,
      clientOrderId: params.clientOrderId || `client-order-${this.counter}`,
      portfolioId: params.portfolioId || "",
      symbolId: params.symbolId || "",
      side: params.side || "buy",
      orderType: params.orderType || "limit",
      quantity: params.quantity || 0,
      price: params.price,
      stopPrice: params.stopPrice,
      timeInForce: params.timeInForce || "day",
      status: "pending_new",
      filledQuantity: 0,
      avgFillPrice: 0,
      leavesQuantity: params.quantity || 0,
      createdAt: now,
      updatedAt: now,
      metadata: params.metadata || {},
      idempotencyKey,
      correlationId: params.correlationId,
    };

    if (idempotencyKey) {
      this.idempotencyIndex.set(idempotencyKey, order.id);
    }

    this.emit("execution.order.created", order);
    this.emit("execution.order.validated", order);

    if (!order.portfolioId || !order.symbolId || order.quantity <= 0) {
      order = transition(order, "rejected", "Invalid order parameters");
      this.emit("execution.order.rejected", order, { reason: order.error });
      this.orders.set(order.id, order);
      return order;
    }

    try {
      const result = await this.adapter.submitOrder(order);
      order.brokerOrderId = result.brokerOrderId;
      this.emit("execution.order.submitted", order, { brokerOrderId: result.brokerOrderId });
      order = transition(order, "new");
      this.emit("execution.order.accepted", order);
    } catch (error) {
      order = transition(order, "rejected", error instanceof Error ? error.message : "Unknown error");
      this.emit("execution.order.rejected", order, { reason: order.error });
    }

    this.orders.set(order.id, order);
    if (this.db) {
      try {
        await (this.db as any).execution.createOrder({
          id: order.id,
          clientOrderId: order.clientOrderId,
          portfolioId: order.portfolioId,
          symbolId: order.symbolId,
          side: order.side,
          orderType: order.orderType,
          quantity: String(order.quantity),
          price: order.price ? String(order.price) : undefined,
          stopPrice: order.stopPrice ? String(order.stopPrice) : undefined,
          timeInForce: order.timeInForce,
          status: order.status,
          filledQuantity: String(order.filledQuantity),
          avgFillPrice: String(order.avgFillPrice),
          leavesQuantity: String(order.leavesQuantity),
          brokerOrderId: order.brokerOrderId,
          error: order.error,
          idempotencyKey: order.idempotencyKey,
          correlationId: order.correlationId,
          metadata: order.metadata,
        });
      } catch (error) {
        logger.error("Failed to persist order", { orderId: order.id, error });
      }
    }
    return order;
  }

  async getOrder(orderId: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Order not found");
    return order;
  }

  async cancelOrder(orderId: string): Promise<Order> {
    let order = this.orders.get(orderId);
    if (!order) throw new Error("Order not found");
    if (order.status === "cancelled") {
      return order;
    }
    if (!canTransition(order.status, "cancelled")) {
      throw new Error(`Cannot cancel order in status ${order.status}`);
    }
    if (order.brokerOrderId) {
      await this.adapter.cancelOrder(orderId, order.brokerOrderId);
    }
    order = transition(order, "cancelled");
    this.emit("execution.order.cancelled", order);
    this.orders.set(orderId, order);
    return order;
  }

  async listOrders(): Promise<Order[]> {
    return Array.from(this.orders.values());
  }

  async getFills(orderId: string): Promise<Fill[]> {
    return this.fills.get(orderId) || [];
  }

  async applyFill(orderId: string, fill: Partial<Fill>): Promise<Order> {
    let order = this.orders.get(orderId);
    if (!order) throw new Error("Order not found");

    const fullFill: Fill = {
      id: fill.id || `fill-${Date.now()}`,
      orderId,
      symbolId: order.symbolId,
      side: order.side,
      quantity: fill.quantity || 0,
      price: fill.price || 0,
      commission: fill.commission || 0,
      fees: fill.fees || 0,
      timestamp: new Date(),
      metadata: fill.metadata || {},
    };

    const existingFills = this.fills.get(orderId) || [];
    const isDuplicateFill = existingFills.some(
      (existing) =>
        existing.quantity === fullFill.quantity &&
        existing.price === fullFill.price &&
        existing.symbolId === fullFill.symbolId &&
        existing.side === fullFill.side,
    );

    if (isDuplicateFill) {
      const totalQuantity = getTotalFillQuantity(existingFills);
      const currentStatus: OrderStatus = totalQuantity >= order.quantity ? "filled" : "partially_filled";
      return { ...order, status: currentStatus };
    }

    const allFills = [...existingFills, fullFill];
    this.fills.set(orderId, allFills);

    if (this.db) {
      try {
        await (this.db as any).execution.createFill({
          id: fullFill.id,
          orderId,
          symbolId: fullFill.symbolId,
          side: fullFill.side,
          quantity: String(fullFill.quantity),
          price: String(fullFill.price),
          commission: String(fullFill.commission),
          fees: String(fullFill.fees),
          metadata: fullFill.metadata,
        });
      } catch (error) {
        logger.error("Failed to persist fill", { fillId: fullFill.id, error });
      }
    }

    const totalQuantity = getTotalFillQuantity(allFills);
    const newStatus: OrderStatus = totalQuantity >= order.quantity ? "filled" : "partially_filled";
    order = {
      ...order,
      ...transition(order, newStatus),
      filledQuantity: totalQuantity,
      leavesQuantity: Math.max(0, order.quantity - totalQuantity),
      avgFillPrice: getAverageFillPrice(allFills),
    };
    this.emit(newStatus === "filled" ? "execution.order.filled" : "execution.order.partially_filled", order, { fillId: fullFill.id, fillQuantity: fullFill.quantity, fillPrice: fullFill.price });
    this.orders.set(orderId, order);
    return order;
  }

  async expireOrder(orderId: string): Promise<Order> {
    let order = this.orders.get(orderId);
    if (!order) throw new Error("Order not found");
    if (!canTransition(order.status, "expired")) {
      throw new Error(`Cannot expire order in status ${order.status}`);
    }
    order = transition(order, "expired", "Order expired");
    this.emit("execution.order.expired", order);
    this.orders.set(orderId, order);
    return order;
  }

  async receiveFill(fill: Partial<Fill>): Promise<Order> {
    const orderId = fill.orderId;
    if (!orderId) throw new Error("fill.orderId is required");
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Order not found");
    const fillEvent = {
      id: `fill-${Date.now()}`,
      orderId,
      symbolId: fill.symbolId || order.symbolId,
      side: fill.side || order.side,
      quantity: fill.quantity || 0,
      price: fill.price || 0,
      commission: fill.commission || 0,
      fees: fill.fees || 0,
      timestamp: new Date(),
      correlationId: order.correlationId || fill.correlationId,
      idempotencyKey: order.idempotencyKey || fill.idempotencyKey,
      metadata: {
        traceId: order.metadata?.traceId || `execution-${Date.now()}`,
        strategyId: order.metadata?.strategyId,
        workflowId: order.metadata?.workflowId,
        taskId: order.metadata?.taskId,
        userId: order.metadata?.userId,
        sessionId: order.metadata?.sessionId,
        initiatedBy: order.metadata?.initiatedBy,
        ...fill.metadata,
      },
    };
    this.emit("execution.fill.received", fillEvent as unknown as Order);
    return this.applyFill(orderId, fill);
  }
}
