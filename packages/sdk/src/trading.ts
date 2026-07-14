import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface Order {
  id: string;
  symbol: string;
  side: string;
  type: string;
  quantity: number;
  price?: number;
  status: string;
  filledQuantity: number;
  timestamp: string;
}

export interface PlaceOrderInput {
  symbol: string;
  side: string;
  type: string;
  quantity: number;
  price?: number;
}

export class TradingApi {
  constructor(private client: ApiClient) {}

  async getOrders(): Promise<ApiResponse<Order[]>> {
    return this.client.get<Order[]>("/api/v1/trading/orders");
  }

  async placeOrder(input: PlaceOrderInput): Promise<ApiResponse<Order>> {
    return this.client.post<Order>("/api/v1/trading/orders", input);
  }

  async cancelOrder(orderId: string): Promise<ApiResponse<Order>> {
    return this.client.post<Order>(`/api/v1/trading/orders/${orderId}/cancel`);
  }
}
