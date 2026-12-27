import { getAccessToken, getSession } from "@/modules/auth/session";
import { hasPartnerAccess } from "@/modules/auth/roles";

import { ApiError, send, type SendOptions } from "./send";

type ApiOptions = SendOptions & {
  /** Fail straight away when nobody is signed in. */
  requireAuth?: boolean;
};

/**
 * HTTP call for screens. Adds the access token when signed in, and the B2B
 * header for travel partners. Guests can still call public endpoints.
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { requireAuth = false, headers, ...rest } = options;

  const attempt = (token: string | null) =>
    send<T>(path, {
      ...rest,
      headers: {
        ...headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(hasPartnerAccess(getSession()?.roles) ? { "X-CHANNEL": "B2B" } : {}),
      },
    });

  const token = await getAccessToken();
  if (!token && requireAuth) throw new ApiError("Please sign in to continue.", 401);

  try {
    return await attempt(token);
  } catch (error) {
    const rejected = error instanceof ApiError && error.status === 401;
    if (!rejected || !token) throw error;
    // The server no longer accepts this token: get a new one and retry once.
    const newToken = await getAccessToken({ rejectedToken: token });
    if (!newToken) throw new ApiError("Your session has expired. Please sign in again.", 401);
    return attempt(newToken);
  }
}
