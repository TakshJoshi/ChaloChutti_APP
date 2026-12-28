import { env } from "@/config/env";

const REQUEST_TIMEOUT_MS = 15_000;

/** The backend wraps some responses in this, and sends others as they are. */
type Envelope = { status?: unknown; message?: unknown; data?: unknown; traceId?: unknown };

/** `status` is the HTTP status, or 0 when no response arrived. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Messages by request field, e.g. "guestDetails[0].email". */
    readonly fields: Record<string, string> = {},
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

/** Some messages are codes that mean nothing to users, e.g. "room.not.found". */
const isReadable = (text: unknown): text is string =>
  typeof text === "string" && !!text.trim() && !/^\w+(\.\w+)+$/.test(text.trim());

/** The backend puts field errors in `data`; they say more than `message`. */
function toError({ data, message }: Envelope, status: number): ApiError {
  const fields: Record<string, string> = {};
  if (data && typeof data === "object" && !Array.isArray(data)) {
    for (const [field, text] of Object.entries(data)) if (isReadable(text)) fields[field] = text.trim();
  }
  const text =
    Object.values(fields).join(" ") ||
    (isReadable(message)
      ? message.trim()
      : status === 404
        ? "This is no longer available."
        : `Something went wrong (${status}). Please try again.`);
  return new ApiError(text, status, fields);
}

/** One HTTP call without any session handling. Gives the payload, wrapped or not. Screens should use `api`. */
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
    const envelope: Envelope = json && typeof json === "object" ? json : {};
    if (response.status >= 500) {
      // Lets the backend team find the request in their logs.
      console.warn(`${method} ${path.split("?")[0]} failed (${response.status}), trace ${envelope.traceId ?? "unknown"}`);
    }
    if (!response.ok || envelope.status === "FAILURE") throw toError(envelope, response.status);
    return ("data" in envelope ? envelope.data : json) as T;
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
