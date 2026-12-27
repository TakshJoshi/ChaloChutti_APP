import { env } from "@/config/env";

const REQUEST_TIMEOUT_MS = 15_000;

/** Wrapper the backend puts around most responses. */
export type ApiResponse<T> = {
  statusCode: number;
  status: "SUCCESS" | "FAILURE";
  message: string;
  data: T;
};

/** `status` is the HTTP status, or 0 when no response arrived. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type SendOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  /** Cancels the request, e.g. when a screen no longer needs it. */
  signal?: AbortSignal;
};

/** The backend puts field errors in `data`; they say more than `message`. */
function errorMessage(body: unknown, status: number): string {
  const { data, message } = (body ?? {}) as { data?: unknown; message?: unknown };
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const fields = Object.values(data).filter(
      (value): value is string => typeof value === "string" && !!value.trim(),
    );
    if (fields.length) return fields.join(" ");
  }
  if (typeof message === "string" && message.trim()) return message.trim();
  return `Something went wrong (${status}). Please try again.`;
}

/** One HTTP call without any session handling. Screens should use `api`. */
export async function send<T>(path: string, options: SendOptions = {}): Promise<T> {
  const { method = "GET", body, headers, signal } = options;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, REQUEST_TIMEOUT_MS);
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);

  try {
    const response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON, e.g. an HTML error page from the web server.
      if (response.ok) {
        throw new ApiError("Unexpected response from the server.", response.status);
      }
    }
    if (!response.ok) {
      throw new ApiError(errorMessage(json, response.status), response.status);
    }
    return json as T;
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error;
    throw new ApiError(
      controller.signal.aborted
        ? "The server took too long to respond. Please try again."
        : "Could not reach the server. Check your internet connection.",
      0,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
