export interface EventBus {
  publish(event: {
    id: string;
    timestamp: Date;
    source: string;
    type: string;
    version: string;
    payload: Record<string, unknown>;
    metadata: {
      traceId: string;
      userId?: string;
      sessionId?: string;
    };
  }): Promise<void>;

  subscribe(type: string, handler: (event: Record<string, unknown>) => void): Promise<() => void>;
}
