/**
 * Custom Error Classes for AA Karaoke System
 * Provides typed, structured error handling across server actions and API routes.
 */

/**
 * Base application error — wraps all domain errors with a code and HTTP status.
 */
export class AppError extends Error {
    public readonly code: string;
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(message: string, code = 'INTERNAL_ERROR', statusCode = 500) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.statusCode = statusCode;
        this.isOperational = true; // Expected errors (not programmer bugs)
        Error.captureStackTrace(this, this.constructor);
    }
}

/** Resource not found (e.g. room, session, user) */
export class NotFoundError extends AppError {
    constructor(resource = 'Resource', id?: string | number) {
        super(
            id ? `${resource} dengan ID ${id} tidak ditemukan.` : `${resource} tidak ditemukan.`,
            'NOT_FOUND',
            404
        );
    }
}

/** Invalid input data */
export class ValidationError extends AppError {
    constructor(message: string) {
        super(message, 'VALIDATION_ERROR', 400);
    }
}

/** User is not authenticated */
export class AuthError extends AppError {
    constructor(message = 'Sesi tidak valid. Silakan login kembali.') {
        super(message, 'UNAUTHORIZED', 401);
    }
}

/** User doesn't have permission */
export class ForbiddenError extends AppError {
    constructor(message = 'Anda tidak memiliki izin untuk melakukan aksi ini.') {
        super(message, 'FORBIDDEN', 403);
    }
}

/** Business logic violation (e.g. shift not open, room occupied) */
export class BusinessError extends AppError {
    constructor(message: string, code = 'BUSINESS_ERROR') {
        super(message, code, 422);
    }
}

/** Conflict state (e.g. duplicate entry) */
export class ConflictError extends AppError {
    constructor(message: string) {
        super(message, 'CONFLICT', 409);
    }
}

/**
 * Helper: wrap server action errors for consistent client responses.
 * Always returns a plain object — never throws.
 */
export function handleActionError(error: unknown): { success: false; error: string; code: string } {
    if (error instanceof AppError) {
        return { success: false, error: error.message, code: error.code };
    }
    if (error instanceof Error) {
        return { success: false, error: error.message, code: 'INTERNAL_ERROR' };
    }
    return { success: false, error: 'Terjadi kesalahan yang tidak diketahui.', code: 'UNKNOWN_ERROR' };
}
