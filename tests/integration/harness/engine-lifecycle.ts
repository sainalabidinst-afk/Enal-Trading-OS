import { ExecutionEngine } from "../../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../../engines/orchestrator-engine/src/engine";
import { PortfolioEngine } from "../../../engines/portfolio-engine/src/engine";
import { RiskEngine } from "../../../engines/risk-engine/src/engine";
import { ExecutionEvent, AutomationEvent, OrchestratorEvent } from "@enaltrading/types";

export interface RecordedEvent {
  source: string;
  type: string;
  payload: Record<string, unknown>;
  metadata: Record<string, unknown>;
  timestamp: Date;
}

export class EventCapture {
  private events: RecordedEvent[] = [];

  record<T extends RecordedEvent>(source: string, handler: (event: T) => void): (event: T) => void {
    const wrapped = (event: T) => {
      this.events.push({
        source: event.source,
        type: event.type,
        payload: event.payload,
        metadata: event.metadata as Record<string, unknown>,
        timestamp: event.timestamp,
      });
      handler(event);
    };
    return wrapped;
  }

  push(event: RecordedEvent): void {
    this.events.push(event);
  }

  getEvents(filter?: { source?: string; type?: string }): RecordedEvent[] {
    return this.events.filter((e) => {
      if (filter?.source && e.source !== filter.source) return false;
      if (filter?.type && e.type !== filter.type) return false;
      return true;
    });
  }

  getEventTypes(): string[] {
    return [...new Set(this.events.map((e) => e.type))];
  }

  clear(): void {
    this.events = [];
  }

  assertPublished(source: string, type: string): void {
    const found = this.events.find((e) => e.source === source && e.type === type);
    expect(found, `Expected event ${type} from ${source}`).toBeDefined();
  }

  assertNotPublished(source: string, type: string): void {
    const found = this.events.find((e) => e.source === source && e.type === type);
    expect(found, `Did not expect event ${type} from ${source}`).toBeUndefined();
  }

  assertTraceIdPresent(): void {
    for (const event of this.events) {
      expect(event.metadata.traceId, `traceId missing in ${event.type}`).toBeDefined();
    }
  }

  assertCorrelationIdPresent(): void {
    for (const event of this.events) {
      expect(event.metadata.correlationId, `correlationId missing in ${event.type}`).toBeDefined();
    }
  }
}

export interface EngineContext {
  execution: ExecutionEngine;
  automation: AutomationEngine;
  orchestrator: OrchestratorEngine;
  portfolio: PortfolioEngine;
  risk: RiskEngine;
  capture: EventCapture;
}

export function createEngineContext(): EngineContext {
  const capture = new EventCapture();

  const execution = new ExecutionEngine();
  const automation = new AutomationEngine();
  const orchestrator = new OrchestratorEngine();
  const portfolio = new PortfolioEngine(createMockEventBus(capture));
  const risk = new RiskEngine(createMockEventBus(capture));

  execution.onEvent(capture.record("execution", (e: ExecutionEvent) => {
    automation.receiveExecutionEvent(e);
  }));
  automation.onEvent(capture.record("automation", (e: AutomationEvent) => e));
  orchestrator.onEvent(capture.record("orchestrator", (e: OrchestratorEvent) => e));

  return { execution, automation, orchestrator, portfolio, risk, capture };
}

function createMockEventBus(capture: EventCapture) {
  return {
    publish: async (event: {
      id: string;
      timestamp: Date;
      source: string;
      type: string;
      version: string;
      payload: Record<string, unknown>;
      metadata: Record<string, unknown>;
    }): Promise<void> => {
      capture.push({
        source: event.source,
        type: event.type,
        payload: event.payload,
        metadata: event.metadata,
        timestamp: event.timestamp,
      });
    },
    subscribe: async (_type: string, _handler: (event: Record<string, unknown>) => void) => {
      return () => {};
    },
  };
}
