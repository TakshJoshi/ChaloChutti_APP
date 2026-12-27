import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { signOut } from "@/modules/auth/session";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

async function openHome() {
  await renderRouter("./src/app", { initialUrl: "/" });
  // The first screen only appears once the splash screen's minimum time is over.
  await screen.findByText("Ready to book?", {}, { timeout: 3000 });
}

async function signIn() {
  await fireEvent.changeText(await screen.findByLabelText("Email address"), "asha@example.com");
  await fireEvent.press(screen.getByRole("button", { name: "Get OTP" }));
  await fireEvent.changeText(await screen.findByLabelText("Verification code"), "123456");
  await fireEvent.press(screen.getByRole("button", { name: "Verify code" }));
}

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/auth/login/email")) return jsonResponse({ data: { tempToken: "temp" } });
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles: ["CUSTOMER"] }) });
    return jsonResponse({});
  });
});
afterEach(async () => {
  await act(() => signOut());
});

test("payment is blocked until sign-in, then the user is back on the same payment", async () => {
  await openHome();
  await act(() => router.push("/payment?hotelId=h1&roomId=r1&ratePlanId=1"));
  expect(await screen.findByText("Sign in to pay")).toBeTruthy();
  expect(screen.queryByText("Guest details needed")).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await signIn();

  expect(await screen.findByText("Guest details needed")).toBeTruthy();
  expect(screen).toHavePathname("/payment");
  expect(screen).toHaveSearchParams({ hotelId: "h1", roomId: "r1", ratePlanId: "1" });
});

test("signing out during payment blocks it again", async () => {
  await openHome();
  await act(() => router.push("/payment?hotelId=h1&roomId=r1&ratePlanId=1"));
  await fireEvent.press(await screen.findByRole("button", { name: "Sign in" }));
  await signIn();
  await screen.findByText("Guest details needed");
  await act(() => signOut());
  expect(await screen.findByText("Sign in to pay")).toBeTruthy();
});

test("the Bookings tab asks for sign-in and returns there afterwards", async () => {
  await openHome();
  await act(() => router.navigate("/bookings"));
  await screen.findByText("Sign in to see your hotel and package bookings.");
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await signIn();
  await waitFor(() => expect(screen).toHavePathname("/bookings"));
  expect(screen.getByText("Your hotel and package bookings are coming soon.")).toBeTruthy();
});

test("the sign-in card on Home can be closed", async () => {
  await openHome();
  await fireEvent.press(screen.getByLabelText("Close sign-in message"));
  expect(screen.queryByText("Ready to book?")).toBeNull();
});

test("the travel partner link opens sign-in", async () => {
  await openHome();
  await fireEvent.press(screen.getByText("Travel partner? Sign in here"));
  await waitFor(() => expect(screen).toHavePathname("/login"));
});
