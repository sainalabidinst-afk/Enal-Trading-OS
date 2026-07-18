/**
 * Enal Trading OS — AI Layer
 *
 * AI Subsystem:
 * - LLM Gateway
 * - Prompt Registry
 * - Memory Layer
 * - Explainability
 * - Safety Validator
 * - AI Agents
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "ai-layer" });

// ============================================================================
// LLM Gateway
// ============================================================================

export interface LLMRequest {
  model: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  metadata?: Record<string, unknown>;
}

export interface LLMResponse {
  content: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
}

export class LLMGateway {
  private readonly logger = createLogger({ name: "ai-layer:llm-gateway" });
  private readonly requests = new Map<string, LLMRequest>();
  private readonly responses = new Map<string, LLMResponse>();

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const requestId = `llm-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    this.requests.set(requestId, request);

    this.logger.info("LLM request", { requestId, model: request.model });

    await new Promise((resolve) => setTimeout(resolve, 100));

    const response: LLMResponse = {
      content: `AI analysis for: ${request.prompt.slice(0, 50)}...`,
      model: request.model,
      usage: {
        promptTokens: request.prompt.length / 4,
        completionTokens: 50,
        totalTokens: request.prompt.length / 4 + 50,
      },
      latencyMs: 100,
    };

    this.responses.set(requestId, response);
    return response;
  }

  getRequestHistory(): LLMRequest[] {
    return Array.from(this.requests.values());
  }
}

// ============================================================================
// Prompt Registry
// ============================================================================

export interface PromptTemplate {
  id: string;
  name: string;
  version: string;
  template: string;
  variables: string[];
  model: string;
  temperature: number;
  maxTokens: number;
}

export class PromptRegistry {
  private readonly prompts = new Map<string, PromptTemplate>();
  private readonly logger = createLogger({ name: "ai-layer:prompts" });

  register(prompt: PromptTemplate): void {
    this.prompts.set(prompt.id, prompt);
    this.logger.info("Prompt registered", { id: prompt.id, name: prompt.name });
  }

  get(id: string): PromptTemplate | undefined {
    return this.prompts.get(id);
  }

  render(id: string, variables: Record<string, string>): string {
    const prompt = this.prompts.get(id);
    if (!prompt) throw new Error(`Prompt not found: ${id}`);

    let rendered = prompt.template;
    for (const [key, value] of Object.entries(variables)) {
      rendered = rendered.replace(new RegExp(`\\{${key}\\}`, "g"), value);
    }

    return rendered;
  }
}

// ============================================================================
// Memory Layer
// ============================================================================

export interface MemoryEntry {
  id: string;
  key: string;
  value: unknown;
  metadata: Record<string, unknown>;
  createdAt: Date;
  expiresAt?: Date;
}

export class MemoryLayer {
  private readonly memory = new Map<string, MemoryEntry>();
  private readonly logger = createLogger({ name: "ai-layer:memory" });

  set(key: string, value: unknown, ttlMs?: number): void {
    const entry: MemoryEntry = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      key,
      value,
      metadata: {},
      createdAt: new Date(),
      expiresAt: ttlMs ? new Date(Date.now() + ttlMs) : undefined,
    };

    this.memory.set(key, entry);
  }

  get(key: string): unknown | undefined {
    const entry = this.memory.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt && entry.expiresAt < new Date()) {
      this.memory.delete(key);
      return undefined;
    }
    return entry.value;
  }

  delete(key: string): void {
    this.memory.delete(key);
  }

  clear(): void {
    this.memory.clear();
  }
}

// ============================================================================
// Explainability
// ============================================================================

export interface Explanation {
  decisionId: string;
  reason: string;
  evidence: Record<string, unknown>;
  confidence: number;
  alternatives: Array<{ option: string; confidence: number }>;
  impact: string;
  riskFactors: string[];
}

export class ExplainabilityEngine {
  private readonly logger = createLogger({ name: "ai-layer:explainability" });

  async explain(decisionId: string, context: Record<string, unknown>): Promise<Explanation> {
    this.logger.info("Generating explanation", { decisionId });

    return {
      decisionId,
      reason: "Decision based on confluence of multiple strategy signals with high confidence",
      evidence: context,
      confidence: 0.85,
      alternatives: [
        { option: "Wait for stronger signal", confidence: 0.4 },
        { option: "Reduce position size", confidence: 0.6 },
      ],
      impact: "Moderate impact on portfolio",
      riskFactors: ["Market volatility", "Low liquidity"],
    };
  }
}

// ============================================================================
// Safety Validator
// ============================================================================

export interface SafetyCheck {
  name: string;
  passed: boolean;
  reason: string;
}

export class SafetyValidator {
  private readonly logger = createLogger({ name: "ai-layer:safety" });

  async validateRequest(request: LLMRequest): Promise<SafetyCheck[]> {
    const checks: SafetyCheck[] = [];

    checks.push({
      name: "prompt-length",
      passed: request.prompt.length < 10000,
      reason: request.prompt.length < 10000 ? "Prompt length acceptable" : "Prompt too long",
    });

    checks.push({
      name: "temperature-range",
      passed: (request.temperature ?? 0.7) >= 0 && (request.temperature ?? 0.7) <= 1,
      reason: "Temperature within acceptable range",
    });

    return checks;
  }

  async validateResponse(response: LLMResponse): Promise<SafetyCheck[]> {
    const checks: SafetyCheck[] = [];

    checks.push({
      name: "response-length",
      passed: response.content.length < 5000,
      reason: response.content.length < 5000 ? "Response length acceptable" : "Response too long",
    });

    return checks;
  }
}

// ============================================================================
// AI Layer Service
// ============================================================================

export class AILayerService {
  private readonly logger = createLogger({ name: "ai-layer:service" });
  private readonly eventBus: EventBus;
  private readonly llmGateway = new LLMGateway();
  private readonly promptRegistry = new PromptRegistry();
  private readonly memoryLayer = new MemoryLayer();
  private readonly explainability = new ExplainabilityEngine();
  private readonly safetyValidator = new SafetyValidator();

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
    this.initializePrompts();
  }

  private initializePrompts(): void {
    this.promptRegistry.register({
      id: "market-analysis",
      name: "Market Analysis",
      version: "1.0.0",
      template: "Analyze the market conditions for {symbolId} on {timeframe}. Consider: {factors}",
      variables: ["symbolId", "timeframe", "factors"],
      model: "gpt-4",
      temperature: 0.7,
      maxTokens: 500,
    });

    this.promptRegistry.register({
      id: "risk-assessment",
      name: "Risk Assessment",
      version: "1.0.0",
      template: "Assess the risk for {symbolId} with position size {quantity}. Current exposure: {exposure}",
      variables: ["symbolId", "quantity", "exposure"],
      model: "gpt-4",
      temperature: 0.3,
      maxTokens: 300,
    });
  }

  async analyzeMarket(symbolId: string, timeframe: string): Promise<LLMResponse> {
    const prompt = this.promptRegistry.render("market-analysis", {
      symbolId,
      timeframe,
      factors: "trend, volatility, volume, sentiment",
    });

    const request: LLMRequest = {
      model: "gpt-4",
      prompt,
      temperature: 0.7,
      maxTokens: 500,
    };

    const safetyChecks = await this.safetyValidator.validateRequest(request);
    if (safetyChecks.some((c) => !c.passed)) {
      throw new Error(`Safety check failed: ${safetyChecks.find((c) => !c.passed)?.reason}`);
    }

    const response = await this.llmGateway.complete(request);
    await this.safetyValidator.validateResponse(response);

    await this.eventBus.publish(
      "ai.analysis.completed",
      "ai-layer",
      { symbolId, timeframe, response },
      { priority: "high" }
    );

    return response;
  }
}
