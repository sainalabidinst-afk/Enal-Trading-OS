import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "observability:tracing" });

export interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  operationName: string;
  startTime: Date;
  endTime?: Date;
  durationMs?: number;
  tags: Record<string, string>;
  success: boolean;
  error?: string;
}

export interface TraceOptions {
  serviceName: string;
  samplingRate?: number;
}

export class DistributedTracing {
  private traces: Map<string, TraceSpan[]> = new Map();
  private activeSpans: Map<string, TraceSpan> = new Map();

  constructor(private options: TraceOptions) {}

  startSpan(operationName: string, parentSpanId?: string, tags: Record<string, string> = {}): TraceSpan {
    const traceId = `trace-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const spanId = `span-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const span: TraceSpan = {
      traceId,
      spanId,
      parentSpanId,
      operationName,
      startTime: new Date(),
      tags,
      success: false,
    };
    this.activeSpans.set(spanId, span);
    logger.debug("Trace started", { traceId, spanId, operationName, parentSpanId });
    return span;
  }

  endSpan(spanId: string, success: boolean, error?: string): void {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      logger.warn("Span not found", { spanId });
      return;
    }
    span.endTime = new Date();
    span.durationMs = span.endTime.getTime() - span.startTime.getTime();
    span.success = success;
    span.error = error;
    this.activeSpans.delete(spanId);

    const trace = this.traces.get(span.traceId) || [];
    trace.push(span);
    this.traces.set(span.traceId, trace);

    logger.debug("Trace ended", { traceId: span.traceId, spanId, durationMs: span.durationMs, success });
  }

  getTrace(traceId: string): TraceSpan[] {
    return this.traces.get(traceId) || [];
  }

  getActiveSpans(): TraceSpan[] {
    return Array.from(this.activeSpans.values());
  }
}
