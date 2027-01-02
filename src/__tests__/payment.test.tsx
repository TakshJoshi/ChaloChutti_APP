import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import RazorpayCheckout from "react-native-razorpay";

import { queryClient } from "@/lib/query-client";
import { signIn, signOut } from "@/modules/auth/session";
import { blankGuest } from "@/modules/booking/guests";
import type { PackageQuote } from "@/modules/booking/package-quote";
import type { Quote } from "@/modules/booking/quote";
import { reserve } from "@/modules/booking/reserve";
import { popularPlaces } from "@/modules/search/places";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
let mockIds = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `key-${++mockIds}` }));

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;
const razorpay = RazorpayCheckout.open as jest.Mock;

const minutes = (count: number) => new Date(Date.now() + count * 60_000).toISOString();
const failure = (data: object, status = 400) => jsonResponse({ status: "FAILURE", message: "Invalid", data }, status);
const booking = (change = {}) => ({
  bookingId: 758,
  bookingRef: "PBR1",
  totalAmount: 44940,
  status: "RESERVED",
  expiresAt: minutes(15),
  paymentAllowed: true,
  paymentMode: ["UPI", "CARD"],
  packageSummary: { packageName: "Trip 79" },
  primaryGuest: { name: "Mr Dev Rao (Primary)", email: "dev@example.com", phone: "+91-9876543210" },
  ...change,
});

let summary: object;
let statuses: (string | null)[];
let answers: (() => unknown)[];
let answer: () => unknown;

const calls = (part: string) => fetchMock.mock.calls.filter(([url]) => (url as string).includes(part));
const bodyOf = (call: unknown[]) => JSON.parse((call[1] as { body: string }).body);
const keyOf = (call: unknown[]) => (call[1] as { headers: Record<string, string> }).headers["X-Idempotency-Key"];

beforeEach(async () => {
  queryClient.clear();
  fetchMock.mockReset();
  razorpay.mockReset().mockResolvedValue({ razorpay_payment_id: "pay_1" });
  summary = booking();
  statuses = [null, "SUCCESS"];
  answers = [];
  answer = () =>
    jsonResponse({ gatewayOrderId: "order_1", gatewayPayload: { amountInPaise: 4494000, currency: "INR", keyId: "rzp_test_1" } });
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles: ["CUSTOMER"] }) });
    if (url.includes("/status")) {
      return jsonResponse({ paymentStatus: statuses.length > 1 ? statuses.shift() : statuses[0] });
    }
    if (url.includes("/initiate") || url.includes("/reserve-login")) return (answers.shift() ?? answer)();
    if (url.endsWith("/bookings/758")) return jsonResponse(summary);
    return jsonResponse({});
  });
  await signIn("temp", "123456");
});
afterEach(async () => {
  await act(() => signOut());
});

describe("reserving", () => {
  const day = (date: number) => new Date(2027, 0, date);
  const travellers = { rooms: 1, adults: 3, childAges: [6] };
  const stay = { hotelId: "h1", roomId: "r1", ratePlanId: "37", checkIn: day(18), checkOut: day(20), travellers };
  const trip = { packageId: "79", instanceId: "252", from: popularPlaces.chandigarh, to: popularPlaces.dalhousie, date: day(18), travellers };
  const form = {
    guests: [{ ...blankGuest, title: "Mr" as const, firstName: "Dev ", lastName: "Rao", email: " dev@example.com", mobile: "9876543210" }],
    gst: null,
  };
  const quote = { rooms: 2 } as Quote;
  beforeEach(() => (answer = () => jsonResponse(booking())));

  test("a hotel gets the rooms the group needs and every guest's details", async () => {
    await expect(reserve(stay, quote, form, false)).resolves.toEqual({ bookingId: "758", type: "HOTEL" });
    expect(bodyOf(calls("/bookings/reserve-login")[0])).toEqual({
      hotelId: "h1",
      checkIn: "2027-01-18",
      checkOut: "2027-01-20",
      roomSelections: [{ roomId: "r1", ratePlanId: 37, quantity: 2, adults: 3, children: 1, childAges: [6] }],
      guestDetails: [
        { title: "Mr", firstName: "Dev", lastName: "Rao", email: "dev@example.com", mobileCountryCode: "+91", mobileNumber: "9876543210" },
      ],
    });
  });

  test("a package can be paid in part only when that was offered", async () => {
    const parts = { hotels: [], transfers: [], activities: [] };
    const offered = { trip: { parts }, payLater: { now: 1, later: 2, dueDate: "" } } as unknown as PackageQuote;
    await reserve(trip, offered, form, true);
    await reserve(trip, { ...offered, payLater: null }, form, true);
    expect(calls("/packages/79/reserve-login").map((call) => bodyOf(call).payToBook)).toEqual([true, false]);
    expect(bodyOf(calls("/packages/79/reserve-login")[0])).toMatchObject({
      departureCityId: 9,
      selectedComponents: parts,
      customerPackageId: 252,
    });
  });

  test("the same booking is held once, a changed or expired one again", async () => {
    await reserve(stay, quote, form, false);
    await reserve(stay, quote, form, false);
    expect(calls("/reserve-login")).toHaveLength(1);
    answer = () => jsonResponse(booking({ expiresAt: minutes(-1) }));
    await reserve({ ...stay, checkOut: day(21) }, quote, form, false);
    await reserve({ ...stay, checkOut: day(21) }, quote, form, false);
    expect(calls("/reserve-login")).toHaveLength(3);
    expect(new Set(calls("/reserve-login").map(keyOf)).size).toBe(3);
  });

  test("a try without an answer is repeated with the same key, a refused one is not", async () => {
    answers = [() => Promise.reject(new TypeError("offline")), () => failure({ baseRate: "Rate not available." })];
    await expect(reserve(stay, quote, form, false)).rejects.toMatchObject({ status: 0 });
    await expect(reserve(stay, quote, form, false)).rejects.toThrow("Rate not available.");
    await reserve(stay, quote, form, false);
    const [first, second, third] = calls("/reserve-login").map(keyOf);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });
});

describe("paying", () => {
  const open = async (text: string | RegExp) => {
    await renderRouter("./src/app", { initialUrl: "/checkout?bookingId=758&type=PACKAGE" });
    await screen.findByText(text, {}, { timeout: 3000 });
  };
  const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

  test("the booking is confirmed once the server says so", async () => {
    await open("Trip 79");
    await fireEvent.press(screen.getByLabelText("Credit or debit card"));
    await press("Pay ₹44,940");
    expect(await screen.findByText("Booking confirmed")).toBeTruthy();
    const [initiate] = calls("/initiate");
    expect(bodyOf(initiate)).toMatchObject({ bookingId: 758, bookingType: "PACKAGE", paymentMethod: "CARD" });
    expect(bodyOf(initiate).idempotencyKey).toBe(keyOf(initiate));
    expect(razorpay).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "rzp_test_1",
        order_id: "order_1",
        amount: 4494000,
        prefill: { name: "Dev Rao", email: "dev@example.com", contact: "+919876543210", method: "card" },
      }),
    );
  });

  test("Razorpay's word is not enough", async () => {
    statuses = [null, "PENDING"];
    await open("Trip 79");
    await press("Pay ₹44,940");
    expect(await screen.findByText("Confirming your payment")).toBeTruthy();
    expect(screen.queryByText("Booking confirmed")).toBeNull();
  });

  test("closing Razorpay cancels the payment, and it can be tried again", async () => {
    statuses = [null, "PENDING", null, "SUCCESS"];
    razorpay.mockRejectedValueOnce({ code: 0 });
    await open("Trip 79");
    await press("Pay ₹44,940");
    await screen.findByText("The payment was not completed. You can try again.");
    expect(bodyOf(calls("/PACKAGE/758/payment/cancel")[0])).toEqual({ reason: "USER_CANCELLED" });
    await press("Pay ₹44,940");
    expect(await screen.findByText("Booking confirmed")).toBeTruthy();
  });

  test("a payment that went through anyway is never charged again", async () => {
    statuses = ["SUCCESS"];
    await open("Trip 79");
    await press("Pay ₹44,940");
    expect(await screen.findByText("Booking confirmed")).toBeTruthy();
    expect(calls("/initiate")).toHaveLength(0);
    expect(razorpay).not.toHaveBeenCalled();
  });

  test("a payment still open on the server is cancelled before a new one", async () => {
    answers = [() => failure({ payment: "Payment has already been initiated for this request." })];
    await open("Trip 79");
    await press("Pay ₹44,940");
    expect(await screen.findByText("Booking confirmed")).toBeTruthy();
    expect(calls("/payment/cancel")).toHaveLength(1);
    expect(calls("/initiate")).toHaveLength(2);
  });

  test("part payment shows what is left", async () => {
    summary = booking({ payableNowAmount: 9450, balanceDueDate: "2027-02-28" });
    await open("₹35,490");
    expect(screen.getByRole("button", { name: "Pay ₹9,450" })).toBeTruthy();
    expect(screen.getByText(/^Still to pay by Sun, 28 Feb/)).toBeTruthy();
  });

  test("an expired reservation can't be paid, a paid one is shown as booked", async () => {
    summary = booking({ expiresAt: minutes(-1) });
    await open("Reservation expired");
    expect(screen.queryByText(/^Pay /)).toBeNull();
    summary = booking({ status: "CONFIRMED", paymentAllowed: false });
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(screen.getByText("Booking confirmed")).toBeTruthy());
  });
});
