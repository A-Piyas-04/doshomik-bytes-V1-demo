import { DemoHttpError } from '@/demo/errors';
import { serve } from '@/demo/router';

/** An API failure. `status` 0 means the request never reached the server (offline, timeout). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isNetwork() {
    return this.status === 0;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * The demo has no backend: the demo API in src/demo answers every request in the page, from the
 * captured content and the visitor's saved state, with the real API's paths, shapes and errors.
 * Everything above this function is the app's own code, unchanged.
 */
async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return (await serve(method, path, options)) as T;
  } catch (error) {
    if (error instanceof DemoHttpError) throw new ApiError(error.message, error.status, error.code, error.details);
    if (error instanceof Error && error.name === 'AbortError') throw new ApiError(error.message, 0, 'NETWORK');
    if (__DEV__) console.error(`Demo API ${method} ${path} failed`, error);
    throw new ApiError(error instanceof Error ? error.message : 'Internal error', 500, 'INTERNAL');
  }
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>('GET', path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, { body }),
};
