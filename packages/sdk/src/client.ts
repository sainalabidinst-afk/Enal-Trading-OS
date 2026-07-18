/**
 * Enal Trading OS — SDK Client
 *
 * HTTP client for Enal Trading OS REST API.
 */

import { createLogger } from "@enaltrading/logger";

export interface ClientConfig {
  baseUrl: string;
  apiKey?: string;
  timeoutMs?: number;
}

export interface ClientOptions {
  headers?: Record<string, string>;
}

export class EnalTradingClient {
  private readonly logger = createLogger({ name: "sdk:client" });
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;

  constructor(config: ClientConfig, options?: ClientOptions) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.headers = {
      "Content-Type": "application/json",
      ...(config.apiKey && { Authorization: `Bearer ${config.apiKey}` }),
      ...options?.headers,
    };
  }

  async get<T>(path: string): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: "GET",
      headers: this.headers,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`GET ${path} failed: ${response.status} ${error}`);
    }

    return response.json();
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`POST ${path} failed: ${response.status} ${error}`);
    }

    return response.json();
  }

  async delete<T>(path: string): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: "DELETE",
      headers: this.headers,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`DELETE ${path} failed: ${response.status} ${error}`);
    }

    return response.json();
  }
}
