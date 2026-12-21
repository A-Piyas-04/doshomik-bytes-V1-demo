/**
 * An error the demo API answers with, as the real API would: an HTTP status and a stable code.
 * `api/client.ts` turns it into the app's ApiError, so screens handle it exactly as they handle
 * the real backend's errors.
 */
export class DemoHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DemoHttpError';
  }
}

// The same helpers, messages and codes as apps/api/src/lib/errors.ts.
export const badRequest = (message: string, code = 'BAD_REQUEST') => new DemoHttpError(400, code, message);
export const forbidden = (message = 'You are not allowed to do this', code = 'FORBIDDEN') => new DemoHttpError(403, code, message);
export const notFound = (resource: string) => new DemoHttpError(404, 'NOT_FOUND', `${resource} not found`);
export const conflict = (message: string, code = 'CONFLICT') => new DemoHttpError(409, code, message);

/** Returns the value, or throws a 404 naming the resource. */
export function found<T>(value: T | undefined | null, resource: string): T {
  if (value === undefined || value === null) throw notFound(resource);
  return value;
}
