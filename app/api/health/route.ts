import prisma from "@/lib/prisma";

/**
 * Health Check API Endpoint
 * GET /api/health
 *
 * Returns system health status including database connectivity.
 * Used by PM2, load balancers, and monitoring tools.
 */
export async function GET() {
    const startTime = Date.now();

    const health: {
        status:    'ok' | 'degraded' | 'error';
        timestamp: string;
        uptime:    number;
        services:  Record<string, { status: string; latencyMs?: number; error?: string }>;
    } = {
        status:    'ok',
        timestamp: new Date().toISOString(),
        uptime:    Math.floor(process.uptime()),
        services:  {},
    };

    // ── Check Database ──────────────────────────────────────────────────────
    const dbStart = Date.now();
    try {
        await prisma.$queryRaw`SELECT 1`;
        health.services.database = {
            status:    'connected',
            latencyMs: Date.now() - dbStart,
        };
    } catch (e: any) {
        health.status = 'error';
        health.services.database = {
            status: 'disconnected',
            error:  e.message,
        };
    }

    // ── Check Meilisearch ───────────────────────────────────────────────────
    const meiliHost = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
    const meiliStart = Date.now();
    try {
        const res = await fetch(`${meiliHost}/health`, {
            signal: AbortSignal.timeout(2000), // 2s timeout
        });
        health.services.meilisearch = {
            status:    res.ok ? 'healthy' : 'unhealthy',
            latencyMs: Date.now() - meiliStart,
        };
        if (!res.ok && health.status === 'ok') health.status = 'degraded';
    } catch (e: any) {
        health.services.meilisearch = {
            status: 'unreachable',
            error:  e.message,
        };
        if (health.status === 'ok') health.status = 'degraded';
    }

    // ── Check Socket Server ─────────────────────────────────────────────────
    const socketStart = Date.now();
    try {
        const res = await fetch('http://127.0.0.1:3001/api/tv/rooms', {
            signal: AbortSignal.timeout(2000),
        });
        health.services.socketServer = {
            status:    res.ok ? 'running' : 'error',
            latencyMs: Date.now() - socketStart,
        };
        if (!res.ok && health.status === 'ok') health.status = 'degraded';
    } catch (e: any) {
        health.services.socketServer = {
            status: 'unreachable',
            error:  e.message,
        };
        if (health.status === 'ok') health.status = 'degraded';
    }

    const httpStatus = health.status === 'error' ? 503 : 200;

    return Response.json(health, { status: httpStatus });
}
