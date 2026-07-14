export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

export interface CreateLoggerOptions {
  name: string;
}

let currentTraceId: string | undefined;

export function setCurrentTraceId(traceId: string | undefined) {
  currentTraceId = traceId;
}

export function getCurrentTraceId(): string | undefined {
  return currentTraceId;
}

export function createLogger(_options: CreateLoggerOptions): Logger {
  const prefix = `[${_options.name}]`;

  const formatMeta = (meta?: Record<string, unknown>): string => {
    if (!meta || Object.keys(meta).length === 0) return "";
    const entries = Object.entries(meta).map(([key, value]) => `${key}=${JSON.stringify(value)}`);
    return ` ${entries.join(" ")}`;
  };

  return {
    info: (message: string, meta?: Record<string, unknown>) => {
      const trace = currentTraceId ? ` traceId=${currentTraceId}` : "";
      console.log(`[INFO]${trace} ${prefix} ${message}${formatMeta(meta)}`);
    },
    warn: (message: string, meta?: Record<string, unknown>) => {
      const trace = currentTraceId ? ` traceId=${currentTraceId}` : "";
      console.warn(`[WARN]${trace} ${prefix} ${message}${formatMeta(meta)}`);
    },
    error: (message: string, meta?: Record<string, unknown>) => {
      const trace = currentTraceId ? ` traceId=${currentTraceId}` : "";
      console.error(`[ERROR]${trace} ${prefix} ${message}${formatMeta(meta)}`);
    },
    debug: (message: string, meta?: Record<string, unknown>) => {
      const trace = currentTraceId ? ` traceId=${currentTraceId}` : "";
      console.debug(`[DEBUG]${trace} ${prefix} ${message}${formatMeta(meta)}`);
    },
  };
}
