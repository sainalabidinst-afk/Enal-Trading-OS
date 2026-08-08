import { Request, Response } from "express";

export function getTraceId(request: Request): string {
  const header = request.headers["x-trace-id"];
  if (Array.isArray(header)) {
    return header[0];
  }
  if (typeof header === "string" && header.length > 0) {
    return header;
  }
  return `trace-${Date.now()}`;
}

export async function proxyJsonResponse(
  request: Request,
  response: Response,
  targetUrl: string,
  init: RequestInit = {},
): Promise<void> {
  const upstream = await fetch(targetUrl, {
    ...init,
    headers: {
      ...(init.headers || {}),
      "X-Trace-Id": getTraceId(request),
    },
  });

  const contentType = upstream.headers.get("content-type") || "";
  const rawBody = await upstream.text();

  response.status(upstream.status);
  if (contentType.includes("application/json")) {
    response.type("json");
    response.send(rawBody || "{}");
    return;
  }

  if (rawBody.length > 0) {
    response.type(contentType || "text/plain");
    response.send(rawBody);
    return;
  }

  response.send();
}
