import { Order } from "@enaltrading/types";

export interface BrokerSubmitResult {
  brokerOrderId: string;
  status: string;
  timestamp: Date;
}

export interface BrokerCancelResult {
  success: boolean;
  timestamp: Date;
}

export interface BrokerOrderStatus {
  status: string;
  filledQuantity: number;
  avgFillPrice: number;
  leavesQuantity: number;
  brokerOrderId?: string;
  timestamp: Date;
}

export interface BrokerHealth {
  connected: boolean;
  latencyMs: number;
  totalOrders: number;
  totalFills: number;
  lastOrderAt?: Date;
  errors: string[];
}

export interface BrokerAdapter {
  submitOrder(order: Order): Promise<BrokerSubmitResult>;
  cancelOrder(orderId: string, brokerOrderId: string): Promise<BrokerCancelResult>;
  getOrderStatus(orderId: string, brokerOrderId: string): Promise<BrokerOrderStatus>;
  getHealth(): BrokerHealth;
}
