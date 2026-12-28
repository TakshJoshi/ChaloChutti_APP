import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";

import { ApiError } from "@/lib/http/send";
import { queryClient } from "@/lib/query-client";
import { clearGuests } from "@/modules/booking/guests";

import * as authApi from "./auth-api";

export type Session = {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  accessTokenExpires: number;
  refreshTokenExpires: number;
  roles: string[];
};

const STORAGE_KEY = "session";
const HOUR_MS = 60 * 60 * 1000;
// Refresh slightly early so a token cannot expire while a request is in flight.
const EXPIRY_MARGIN_MS = 30_000;

let session: Session | null = null;
let refreshing: Promise<string | null> | null = null;
const listeners = new Set<() => void>();

export const getSession = () => session;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function setSession(next: Session | null): Promise<void> {
  session = next;
  // Nothing cached for one user may be shown to the next.
  if (!next) queryClient.clear();
  listeners.forEach((listener) => listener());
  try {
    if (next) await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next));
    else await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch (error) {
    // The user stays signed in until the app closes.
    console.warn("Could not save the session", error);
  }
}

/** Accepts epoch seconds, epoch milliseconds, or ISO with nanoseconds. Without a time zone it is UTC. */
function toEpochMs(expiry: string | number | null | undefined, fallbackMs: number): number {
  if (typeof expiry === "number" && expiry > 0) return expiry > 1e12 ? expiry : expiry * 1000;
  if (typeof expiry === "string") {
    const iso = expiry.replace(/(\.\d{3})\d+/, "$1");
    const parsed = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now() + fallbackMs;
}

function readRoles(accessToken: string): string[] {
  try {
    const { roles, role } = jwtDecode<{ roles?: unknown; role?: unknown }>(accessToken);
    if (Array.isArray(roles)) return roles.filter((item) => typeof item === "string");
    return typeof role === "string" ? [role] : [];
  } catch {
    return [];
  }
}

function toSession(tokens: authApi.TokenResponse | null | undefined, previous?: Session): Session {
  const refreshToken = tokens?.refreshToken ?? previous?.refreshToken;
  if (!tokens?.accessToken || !refreshToken) {
    throw new Error("Sign in failed. Please try again.");
  }
  const roles = readRoles(tokens.accessToken);
  return {
    accessToken: tokens.accessToken,
    refreshToken,
    accessTokenExpires: toEpochMs(tokens.accessTokenExpiry, HOUR_MS),
    refreshTokenExpires: toEpochMs(tokens.refreshTokenExpiry, 24 * HOUR_MS),
    roles: roles.length ? roles : (previous?.roles ?? []),
  };
}

/** Restores the saved session when the app starts. */
export async function loadSession(): Promise<void> {
  try {
    const saved = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved) as Session;
    if (!parsed.accessToken || !(parsed.refreshTokenExpires > Date.now())) {
      await setSession(null);
      return;
    }
    session = parsed;
    listeners.forEach((listener) => listener());
  } catch {
    // Unreadable data: start signed out.
    await setSession(null);
  }
}

export async function signIn(tempToken: string, otp: string): Promise<void> {
  await setSession(toSession(await authApi.verifyOtp(tempToken, otp)));
}

export async function signOut(): Promise<void> {
  const current = session;
  // Guest names and email addresses typed for a booking go with the account.
  clearGuests();
  await setSession(null);
  // The user is signed out on this phone even if the server cannot be reached.
  if (current) await authApi.logout(current.accessToken).catch(() => {});
}

async function refresh(current: Session): Promise<string | null> {
  try {
    const next = toSession(await authApi.refreshTokens(current.refreshToken), current);
    // The user signed out, or signed in again, while we were waiting.
    if (session !== current) return session?.accessToken ?? null;
    await setSession(next);
    return next.accessToken;
  } catch (error) {
    if (session !== current) return session?.accessToken ?? null;
    // Only a refused refresh token ends the session, not being offline or a server fault.
    if (error instanceof ApiError && ![400, 401, 403].includes(error.status)) throw error;
    await setSession(null);
    return null;
  }
}

/**
 * A usable access token, refreshed first if needed, or null when signed out.
 * Pass `rejectedToken` when the server refused a token that looked valid.
 */
export async function getAccessToken(
  options: { rejectedToken?: string } = {},
): Promise<string | null> {
  if (!session) return null;
  const expired = Date.now() >= session.accessTokenExpires - EXPIRY_MARGIN_MS;
  const rejected = session.accessToken === options.rejectedToken;
  if (!expired && !rejected) return session.accessToken;

  // Requests that fail together share one refresh.
  refreshing ??= refresh(session).finally(() => {
    refreshing = null;
  });
  return refreshing;
}
