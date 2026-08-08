import type { Request, Response, NextFunction } from "express";

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

const DEFAULT_WINDOW_MS = 60000;
const DEFAULT_MAX_REQUESTS = 100;

export interface RateLimitConfig {
    windowMs?: number;
    max?: number;
    message?: string;
    standardHeaders?: boolean;
    legacyHeaders?: boolean;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
}

export function createRateLimit(config: RateLimitConfig = {}): (req: Request, res: Response, next: NextFunction) => void {
    const {
        windowMs = DEFAULT_WINDOW_MS,
        max = DEFAULT_MAX_REQUESTS,
        message = "Too many requests, please try again later",
        standardHeaders = true,
        legacyHeaders = false,
        skipSuccessfulRequests = false,
        skipFailedRequests = false,
    } = config;

    return (req: Request, res: Response, next: NextFunction) => {
        const key = req.ip || "unknown";
        const now = Date.now();
        
        const record = rateLimitStore.get(key);
        
        if (!record || now > record.resetTime) {
            rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
            if (standardHeaders) {
                res.setHeader("RateLimit-Limit", max);
                res.setHeader("RateLimit-Remaining", max - 1);
                res.setHeader("RateLimit-Reset", Math.ceil((now + windowMs) / 1000));
            }
            if (legacyHeaders) {
                res.setHeader("X-RateLimit-Limit", max);
                res.setHeader("X-RateLimit-Remaining", max - 1);
            }
            return next();
        }
        
        if (record.count >= max) {
            res.status(429).json({ error: message });
            return;
        }
        
        record.count++;
        if (standardHeaders) {
            res.setHeader("RateLimit-Limit", max);
            res.setHeader("RateLimit-Remaining", max - record.count);
            res.setHeader("RateLimit-Reset", Math.ceil(record.resetTime / 1000));
        }
        if (legacyHeaders) {
            res.setHeader("X-RateLimit-Limit", max);
            res.setHeader("X-RateLimit-Remaining", max - record.count);
        }
        
        req.on("end", () => {
            if (!skipSuccessfulRequests && res.statusCode < 400) {
                return;
            }
            if (!skipFailedRequests && res.statusCode >= 400) {
                return;
            }
        });
        
        next();
    };
}

export const rateLimit = createRateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "60000"),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100"),
    message: process.env.RATE_LIMIT_MESSAGE || "Too many requests, please try again later",
    standardHeaders: true,
    legacyHeaders: false,
});

export function rateLimitByIP({
    windowMs = 60000,
    max = 100,
    message,
}: RateLimitConfig = {}): (req: Request, res: Response, next: NextFunction) => void {
    return createRateLimit({ windowMs, max, message });
}

export function rateLimitByAPIKey({
    windowMs = 60000,
    max = 1000,
    message,
}: RateLimitConfig = {}): (req: Request, res: Response, next: NextFunction) => void {
    return (req: Request, res: Response, next: NextFunction) => {
        const apiKey = req.headers["x-api-key"] as string || req.ip;
        return createRateLimit({ windowMs, max, message })(req, res, next);
    };
}