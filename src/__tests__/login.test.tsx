import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";

import { signOut } from "@/modules/auth/session";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// The first screen only appears once the splash screen's minimum time is over.
const AFTER_SPLASH = { timeout: 3000 };

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

function mockServer(roles: string[]) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/auth/login/email")) return jsonResponse({ data: { tempToken: "temp" } });
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles }) });
    if (url.endsWith("/users/me/profile")) {
      return jsonResponse({ data: { firstName: "Asha", lastName: "Rao", email: "asha@example.com" } });
    }
    return jsonResponse({});
  });
}

async function signInThroughScreens() {
  await renderRouter("./src/app", { initialUrl: "/login" });
  await fireEvent.changeText(await screen.findByLabelText("Email address", {}, AFTER_SPLASH), " asha@example.com ");
  await fireEvent.press(screen.getByRole("button", { name: "Get OTP" }));
  await fireEvent.changeText(await screen.findByLabelText("Verification code"), "12 34-56");
  await fireEvent.press(screen.getByRole("button", { name: "Verify code" }));
  await waitFor(() => expect(screen).toHavePathname("/"));
}

beforeEach(() => fetchMock.mockReset());
afterEach(async () => {
  fetchMock.mockResolvedValue(jsonResponse({}));
  await act(() => signOut());
});

test("a customer signs in with OTP and gets no Business tab", async () => {
  mockServer(["CUSTOMER"]);
  await signInThroughScreens();

  const bodies = fetchMock.mock.calls.map(([, init]) => init.body);
  expect(bodies).toContain(JSON.stringify({ email: "asha@example.com" }));
  expect(bodies).toContain(JSON.stringify({ tempToken: "temp", otp: "123456" }));
  expect(await SecureStore.getItemAsync("session")).toContain("CUSTOMER");
  expect(screen.queryByText("Business")).toBeNull();
});

test("a travel partner gets the Business tab, and loses it on sign out", async () => {
  mockServer(["TRAVEL_AGENT_USER"]);
  await signInThroughScreens();
  expect(screen.getAllByText("Business").length).toBeGreaterThan(0);

  await act(() => signOut());
  expect(screen.queryByText("Business")).toBeNull();
  expect(await SecureStore.getItemAsync("session")).toBeNull();
});

test("an invalid email is not sent to the server", async () => {
  await renderRouter("./src/app", { initialUrl: "/login" });
  await fireEvent.changeText(await screen.findByLabelText("Email address", {}, AFTER_SPLASH), "asha@");
  await fireEvent.press(screen.getByRole("button", { name: "Get OTP" }));
  expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
  // Home, behind this screen, may load its own data.
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/auth/"), expect.anything());
});

test("a wrong code shows an error and stays on the screen", async () => {
  mockServer([]);
  await renderRouter("./src/app", { initialUrl: "/verify-otp?tempToken=temp" });
  fetchMock.mockResolvedValue(jsonResponse({ message: "Bad OTP" }, 401));
  await fireEvent.changeText(await screen.findByLabelText("Verification code", {}, AFTER_SPLASH), "000000");
  await fireEvent.press(screen.getByRole("button", { name: "Verify code" }));
  expect(await screen.findByText("Invalid or expired code.")).toBeTruthy();
  expect(screen).toHavePathname("/verify-otp");
});
