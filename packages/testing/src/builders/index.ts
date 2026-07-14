import {
  Order,
  OrderSide,
  OrderType,
  OrderStatus,
  TimeInForce,
} from "@enaltrading/types";

export class OrderBuilder {
  private order: Partial<Order> = {
    id: "order-123",
    clientOrderId: "client-order-123",
    portfolioId: "portfolio-123",
    symbolId: "symbol-123",
    side: "buy",
    orderType: "limit",
    quantity: 100,
    price: 150,
    timeInForce: "day",
    status: "pending_new",
    filledQuantity: 0,
    avgFillPrice: 0,
    leavesQuantity: 100,
    createdAt: new Date(),
    updatedAt: new Date(),
    metadata: {},
  };

  withSide(side: OrderSide): this {
    this.order.side = side;
    return this;
  }

  withStatus(status: OrderStatus): this {
    this.order.status = status;
    return this;
  }

  withOrderType(orderType: OrderType): this {
    this.order.orderType = orderType;
    return this;
  }

  withQuantity(quantity: number): this {
    this.order.quantity = quantity;
    this.order.leavesQuantity = quantity;
    return this;
  }

  withPrice(price: number): this {
    this.order.price = price;
    return this;
  }

  withStopPrice(stopPrice: number): this {
    this.order.stopPrice = stopPrice;
    return this;
  }

  withTimeInForce(timeInForce: TimeInForce): this {
    this.order.timeInForce = timeInForce;
    return this;
  }

  withFilledQuantity(quantity: number): this {
    this.order.filledQuantity = quantity;
    return this;
  }

  withAvgFillPrice(price: number): this {
    this.order.avgFillPrice = price;
    return this;
  }

  withBrokerOrderId(brokerOrderId: string): this {
    this.order.brokerOrderId = brokerOrderId;
    return this;
  }

  withError(error: string): this {
    this.order.error = error;
    return this;
  }

  build(): Order {
    return this.order as Order;
  }
}

export function createOrder(overrides?: Partial<Order>): Order {
  const builder = new OrderBuilder();
  if (overrides) {
    return { ...builder.build(), ...overrides } as Order;
  }
  return builder.build();
}
