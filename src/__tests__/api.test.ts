import { api } from "@/lib/http/api";
import { getSession, signIn, signOut } from "@/modules/auth/session";
import { suggestPlaces } from "@/modules/search/places";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const headersOf = (call: number) => fetchMock.mock.calls[call][1].headers;
const refreshCalls = () => fetchMock.mock.calls.filter(([url]) => url.endsWith("/refreshToken"));

async function signInAs(options: Parameters<typeof tokens>[0]) {
  fetchMock.mockResolvedValueOnce(jsonResponse({ data: tokens(options) }));
  await signIn("temp", "123456");
  fetchMock.mockReset();
}

beforeEach(() => fetchMock.mockReset());
afterEach(async () => {
  fetchMock.mockResolvedValue(jsonResponse({}));
  await signOut();
});

test("guests call public endpoints without a token or B2B header", async () => {
  fetchMock.mockResolvedValue(jsonResponse({ hotels: [] }));
  await expect(api("/hotels")).resolves.toEqual({ hotels: [] });
  expect(headersOf(0)).not.toHaveProperty("Authorization");
  expect(headersOf(0)).not.toHaveProperty("X-CHANNEL");
});

test("guests cannot call private endpoints", async () => {
  await expect(api("/me", { requireAuth: true })).rejects.toMatchObject({ status: 401 });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("only travel partners send the B2B header", async () => {
  await signInAs({ roles: ["TRAVEL_AGENT_ADMIN"] });
  fetchMock.mockResolvedValue(jsonResponse({}));
  await api("/hotels");
  expect(headersOf(0)["X-CHANNEL"]).toBe("B2B");

  await signOut();
  await signInAs({ roles: ["CUSTOMER"] });
  fetchMock.mockResolvedValue(jsonResponse({}));
  await api("/hotels");
  expect(headersOf(0)).not.toHaveProperty("X-CHANNEL");
  expect(headersOf(0).Authorization).toMatch(/^Bearer /);
});

test("parallel requests with an expired token share one refresh", async () => {
  await signInAs({ name: "old", expiresInMs: -1000 });
  const fresh = tokens({ name: "new" });
  fetchMock.mockImplementation(async (url: string) =>
    jsonResponse(url.endsWith("/refreshToken") ? { data: fresh } : {}),
  );
  await Promise.all([api("/a"), api("/b"), api("/c")]);

  expect(refreshCalls()).toHaveLength(1);
  expect(refreshCalls()[0][1].headers.Authorization).toBe("Bearer refresh-old");
  expect(headersOf(1).Authorization).toBe(`Bearer ${fresh.accessToken}`);
});

test("a 401 refreshes the token and retries once", async () => {
  await signInAs({ name: "old" });
  const fresh = tokens({ name: "new" });
  fetchMock
    .mockResolvedValueOnce(jsonResponse({}, 401))
    .mockResolvedValueOnce(jsonResponse({ data: fresh }))
    .mockResolvedValueOnce(jsonResponse({ ok: true }));
  await expect(api("/a")).resolves.toEqual({ ok: true });
  expect(headersOf(2).Authorization).toBe(`Bearer ${fresh.accessToken}`);
});

test("a refused refresh token signs the user out", async () => {
  await signInAs({ expiresInMs: -1000 });
  fetchMock.mockResolvedValue(jsonResponse({}, 401));
  await expect(api("/a", { requireAuth: true })).rejects.toMatchObject({ status: 401 });
  expect(getSession()).toBeNull();
});

test("being offline does not sign the user out", async () => {
  await signInAs({ expiresInMs: -1000 });
  fetchMock.mockRejectedValue(new TypeError("Network request failed"));
  await expect(api("/a")).rejects.toMatchObject({ status: 0 });
  expect(getSession()).not.toBeNull();
});

test("signing out during a refresh does not sign the user back in", async () => {
  await signInAs({ expiresInMs: -1000 });
  let finishRefresh = (_: unknown) => {};
  fetchMock.mockImplementation((url: string) =>
    url.endsWith("/refreshToken")
      ? new Promise((resolve) => (finishRefresh = resolve))
      : Promise.resolve(jsonResponse({})),
  );
  const request = api("/a", { requireAuth: true });
  await signOut();
  finishRefresh(jsonResponse({ data: tokens({ name: "late" }) }));
  await expect(request).rejects.toMatchObject({ status: 401 });
  expect(getSession()).toBeNull();
});

test("field errors from the backend are shown", async () => {
  fetchMock.mockResolvedValue(
    jsonResponse({ message: "Validation failed", data: { email: "Email is not valid" } }, 400),
  );
  await expect(api("/a")).rejects.toThrow("Email is not valid");
});

test("an error keeps the message of each field", async () => {
  const data = { "guestDetails[0].email": "Email is not valid" };
  fetchMock.mockResolvedValue(jsonResponse({ status: "FAILURE", message: "Invalid", data }, 400));
  await expect(api("/a")).rejects.toMatchObject({ fields: data });
});

test("server codes are not shown to users", async () => {
  fetchMock.mockResolvedValue(jsonResponse({ message: "room.not.found", data: null }, 404));
  await expect(api("/a")).rejects.toThrow("This is no longer available.");
  fetchMock.mockResolvedValue(
    jsonResponse({ message: "Some fields are invalid.", data: { checkIn: "jakarta.validation.constraints.NotNull.message" } }, 400),
  );
  await expect(api("/a")).rejects.toThrow("Some fields are invalid.");
});

test("answers come without their envelope, whether they have one or not", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse({ status: "SUCCESS", message: "OK", data: { id: 1 } }));
  await expect(api("/a")).resolves.toEqual({ id: 1 });
  fetchMock.mockResolvedValueOnce(jsonResponse({ id: 1, status: "RESERVED" }));
  await expect(api("/a")).resolves.toEqual({ id: 1, status: "RESERVED" });
  fetchMock.mockResolvedValueOnce(jsonResponse({ status: "FAILURE", message: "Not possible", data: null }));
  await expect(api("/a")).rejects.toThrow("Not possible");
});

test("an expiry without a time zone is UTC", async () => {
  const expiry = new Date(Date.now() + 3_600_000).toISOString();
  fetchMock.mockResolvedValueOnce(jsonResponse({ data: { ...tokens(), accessTokenExpiry: expiry.replace("Z", "") } }));
  await signIn("temp", "123456");
  expect(getSession()?.accessTokenExpires).toBe(Date.parse(expiry));
});

test("trips are searched by city, never by state", async () => {
  const city = { type: "CITY", id: "25", name: "Chandigarh" };
  fetchMock.mockResolvedValue(jsonResponse({ suggestions: [{ type: "STATE", id: "30", name: "Chandigarh" }, city] }));
  await expect(suggestPlaces("packages", "chan")).resolves.toEqual([city]);
  fetchMock.mockResolvedValue(jsonResponse({ data: [city] }));
  await expect(suggestPlaces("packages", "chan")).resolves.toEqual([city]);
});
