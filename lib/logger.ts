/**
 * Structured Logger for AA Karaoke System
 * Replaces scattered console.log calls with consistent, leveled logging.
 * In production, only WARN and ERROR are shown.
 * In development, all levels are shown.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
    debug: 0,
    info:  1,
    warn:  2,
    error: 3,
};

const CURRENT_LEVEL: LogLevel =
    (process.env.LOG_LEVEL as LogLevel) ??
    (process.env.NODE_ENV === 'production' ? 'warn' : 'debug');

function shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[CURRENT_LEVEL];
}

function formatMessage(level: LogLevel, context: string, message: string, meta?: Record<string, unknown>): string {
    const ts = new Date().toISOString();
    const metaStr = meta ? ` | ${JSON.stringify(meta)}` : '';
    return `[${ts}] [${level.toUpperCase()}] [${context}] ${message}${metaStr}`;
}

export const logger = {
    debug(context: string, message: string, meta?: Record<string, unknown>) {
        if (!shouldLog('debug')) return;
        console.debug(formatMessage('debug', context, message, meta));
    },

    info(context: string, message: string, meta?: Record<string, unknown>) {
        if (!shouldLog('info')) return;
        console.info(formatMessage('info', context, message, meta));
    },

    warn(context: string, message: string, meta?: Record<string, unknown>) {
        if (!shouldLog('warn')) return;
        console.warn(formatMessage('warn', context, message, meta));
    },

    error(context: string, message: string, error?: unknown, meta?: Record<string, unknown>) {
        if (!shouldLog('error')) return;
        const errStr = error instanceof Error
            ? ` | Error: ${error.message}\n${error.stack}`
            : error ? ` | ${String(error)}` : '';
        console.error(formatMessage('error', context, message, meta) + errStr);
    },
};

export default logger;
