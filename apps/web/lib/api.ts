/**
 * Centralized, type-safe API client for the OpsPilot NestJS backend.
 *
 * - Reads NEXT_PUBLIC_API_URL for the base URL; never hardcodes it.
 * - Sends credentials (session cookies set by Better Auth) on every request.
 * - Throws ApiError on non-2xx responses so callers can handle errors uniformly.
 */

import type { ApiErrorBody } from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: ApiErrorBody,
  ) {
    super(body.message ?? `API error ${status}`);
    this.name = "ApiError";
  }

  /** True when the session is missing or expired. */
  get isUnauthorized() {
    return this.status === 401;
  }

  /** True when the user is authenticated but lacks permission. */
  get isForbidden() {
    return this.status === 403;
  }

  /** True when the requested resource does not exist. */
  get isNotFound() {
    return this.status === 404;
  }
}

// ---------------------------------------------------------------------------
// Core fetch wrapper
// ---------------------------------------------------------------------------

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface RequestOptions {
  credentials?: RequestCredentials;
  cache?: RequestCache;
  signal?: AbortSignal;
  method?: HttpMethod;
  body?: unknown;
  /** Extra headers merged with the defaults. */
  headers?: Record<string, string>;
  /** Passed straight through to `fetch`. Useful for Next.js cache options. */
  next?: NextFetchRequestConfig;
}

async function request<T>(
  path: string,
  {
    method = "GET",
    body,
    headers: extraHeaders,
    next,
    signal,
    credentials = "include",
    cache,
  }: RequestOptions = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extraHeaders,
  };

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
    credentials,
    cache,
    signal,
    next,
  });

  if (!response.ok) {
    let errorBody: ApiErrorBody;
    try {
      errorBody = (await response.json()) as ApiErrorBody;
    } catch {
      errorBody = {
        statusCode: response.status,
        message: response.statusText || "Unknown error",
        error: "Unknown",
      };
    }
    throw new ApiError(response.status, errorBody);
  }

  // 204 No Content — return an empty object cast to T
  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

async function requestBlob(
  path: string,
  {
    headers: extraHeaders,
    next,
    signal,
  }: Omit<RequestOptions, "method" | "body"> = {},
): Promise<Blob> {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "*/*",
      ...extraHeaders,
    },
    credentials: "include",
    next,
    signal,
  });

  if (!response.ok) {
    let errorBody: ApiErrorBody;
    try {
      errorBody = (await response.json()) as ApiErrorBody;
    } catch {
      errorBody = {
        statusCode: response.status,
        message: response.statusText || "Unknown error",
        error: "Unknown",
      };
    }
    throw new ApiError(response.status, errorBody);
  }

  return response.blob();
}

// ---------------------------------------------------------------------------
// Typed resource helpers
// ---------------------------------------------------------------------------

export const api = {
  get<T>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
    return request<T>(path, { ...options, method: "GET" });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method">,
  ) {
    return request<T>(path, { ...options, method: "POST", body });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method">,
  ) {
    return request<T>(path, { ...options, method: "PATCH", body });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method">,
  ) {
    return request<T>(path, { ...options, method: "PUT", body });
  },

  delete<T>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
    return request<T>(path, { ...options, method: "DELETE" });
  },

  /** Multipart POST. Do not set Content-Type; the browser sets the boundary. */
  postForm<T>(
    path: string,
    body: FormData,
    options?: Omit<RequestOptions, "method" | "body">,
  ) {
    return request<T>(path, { ...options, method: "POST", body });
  },

  /** Authenticated binary download (e.g. job photo content). */
  getBlob(path: string, options?: Omit<RequestOptions, "method" | "body">) {
    return requestBlob(path, options);
  },
};
