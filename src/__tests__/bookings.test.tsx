import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { openPdf } from "@/lib/open-pdf";
import { queryClient } from "@/lib/query-client";
import { signIn, signOut } from "@/modules/auth/session";
import { getBooking, getBookings } from "@/modules/bookings/bookings-api";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@/lib/open-pdf", () => ({ openPdf: jest.fn() }));

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const hotelRow = {
  bookingId: 2831,
  bookingRef: "BRK1",
  bookingType: "HOTEL",
  status: "CONFIRMED",
  hotelName: "Pax Hotel",
  city: "Dalhousie",
  checkIn: "2027-01-18",
  checkOut: "2027-01-19",
  totalAmount: 2835,
};
const packageRow = {
  id: 758,
  referenceNumber: "PBR1",
  type: "PACKAGE",
  bookingStatus: "UPCOMING",
  destination: "Dalhousie",
  travelStartDate: "2027-03-08",
  travelEndDate: "2027-03-12",
  payableAmount: 44940,
  taxInvoiceAvailable: true,
  taxInvoiceKind: "FINAL",
};
const hotel = (change = {}) => ({
  bookingRef: "BRK1",
  bookingDateTime: "2026-12-28T18:05:00.123456",
  status: "CONFIRMED",
  totalAmount: 2835,
  hotelSummary: { hotelName: "Pax Hotel ", location: "Dalhousie" },
  staySummary: { checkIn: "2027-01-18", checkOut: "2027-01-19", nightsDisplay: "1 Night", occupancyDisplay: "1 Room | 2 Adults" },
  primaryGuest: { name: "Mr Dev Rao (Primary)", email: "dev@example.com", phone: "+91-9876543210" },
  costBreakup: { hotelFare: 3000, taxes: 135, serviceFees: 0, discount: 300, totalDue: 2835 },
  payment: { paidAmount: 2835, pendingAmount: 0 },
  cancellation: { cancellable: true, cancellationCharge: 500, refundAmount: 2335, cancellationPolicyText: "Charges apply." },
  ...change,
});

let list: (url: string) => object;
let details: object;
let cancelAnswer: () => ReturnType<typeof jsonResponse>;

const calls = (part: string) => fetchMock.mock.calls.filter(([url]) => (url as string).includes(part));
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const open = async (path: string, text: string) => {
  await renderRouter("./src/app", { initialUrl: path });
  await screen.findByText(text, {}, { timeout: 3000 });
};

beforeEach(async () => {
  queryClient.clear();
  jest.mocked(openPdf).mockReset();
  fetchMock.mockReset();
  list = () => ({ content: [hotelRow, packageRow], last: true });
  details = hotel();
  cancelAnswer = () => jsonResponse({ status: "SUCCESS", data: null });
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles: ["CUSTOMER"] }) });
    if (url.includes("/user/booking/me")) return jsonResponse({ data: list(url) });
    if (url.includes("/user/booking/")) return jsonResponse({ data: details });
    if (url.endsWith("/cancellation-preview")) return jsonResponse({ data: { cancellationCharge: 9450, refundAmount: 0 } });
    if (url.endsWith("/cancel")) return cancelAnswer();
    if (/confirmation|voucher|pdf/.test(url)) return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(4) };
    return jsonResponse({});
  });
  await signIn("temp", "123456");
});
afterEach(async () => {
  await act(() => signOut());
});

test("hotel and package bookings are listed together, and one opens", async () => {
  await open("/bookings", "Pax Hotel");
  expect(screen.getByText("Mon, 18 Jan – Tue, 19 Jan")).toBeTruthy();
  expect(screen.getByText("₹44,940")).toBeTruthy();
  expect(screen.getByText("Upcoming")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Dalhousie, /));
  expect(screen).toHavePathname("/booking");
  expect(screen).toHaveSearchParams({ id: "758", type: "PACKAGE", invoiceKind: "FINAL" });
});

test("the list is read the way the server really sends it", async () => {
  const row = { id: 759, bookingId: "PBR9", bookingType: "PACKAGE", hotelName: "Amritsar Trip", bookingDate: "2027-01-01", amount: 40079, status: "CANCELLED" };
  list = () => ({ page: 0, size: 10, data: [row], totalElements: 1, totalPages: 1 });
  await open("/bookings", "Amritsar Trip");
  for (const text of ["Cancelled", "PBR9", "Booked Fri, 1 Jan", "₹40,079"]) expect(screen.getByText(text)).toBeTruthy();
  list = () => ({ page: 0, data: [row], totalPages: 2 });
  expect((await getBookings("", 0)).nextPage).toBe(1);
  await fireEvent.press(screen.getByLabelText(/^Amritsar Trip, /));
  expect(screen).toHaveSearchParams({ id: "759", type: "PACKAGE" });
});

test("bookings can be searched", async () => {
  await open("/bookings", "Pax Hotel");
  list = () => ({ content: [], last: true });
  await fireEvent.changeText(screen.getByLabelText("Search your bookings"), "zzz");
  expect(await screen.findByText("No bookings found")).toBeTruthy();
  expect(calls("search=zzz")).toHaveLength(1);
});

test("more pages load until the last one", async () => {
  list = (url) => ({ content: [hotelRow], last: url.includes("page=1") });
  expect((await getBookings("", 0)).nextPage).toBe(1);
  expect((await getBookings("", 1)).nextPage).toBeNull();
});

test("a booking shows its stay, guest and price, and opens its voucher", async () => {
  await open("/booking?id=2831&type=HOTEL", "Pax Hotel");
  expect(calls("/user/booking/2831?bookingType=HOTEL")).toHaveLength(1);
  for (const text of ["BRK1", "Mr Dev Rao", "1 Night · 1 Room · 2 Adults", "−₹300"]) expect(screen.getByText(text)).toBeTruthy();
  await press("Open voucher");
  await waitFor(() => expect(openPdf).toHaveBeenCalledWith(expect.any(ArrayBuffer), "BRK1-voucher.pdf"));
  expect(calls("/bookings/2831/confirmation")).toHaveLength(1);
});

test("a hotel booking is cancelled only after the charge is shown and confirmed", async () => {
  await open("/booking?id=2831&type=HOTEL", "Pax Hotel");
  await press("Cancel booking");
  expect(await screen.findByText("₹500")).toBeTruthy();
  expect(screen.getByText("₹2,335")).toBeTruthy();
  expect(calls("/cancel")).toHaveLength(0);
  await fireEvent.press(screen.getByLabelText("Booked by mistake"));
  details = hotel({ status: "CANCELLED", refund: { amount: 2335, status: "PENDING" } });
  await press("Yes, cancel booking");
  expect(await screen.findByText("₹2,335 on its way")).toBeTruthy();
  expect(JSON.parse(calls("/bookings/2831/cancel")[0][1].body)).toEqual({ reason: "Booked by mistake" });
  expect(screen.queryByText("Cancel booking")).toBeNull();
  expect(screen.getByText("Open cancellation voucher")).toBeTruthy();
  expect(screen.queryByText("Open voucher")).toBeNull();
});

test("a package asks the server for its charge, and a refused cancellation says why", async () => {
  details = hotel({ hotelSummary: null, staySummary: null, packageDetails: { packageName: "Trip 79", totalNights: 4 } });
  cancelAnswer = () => jsonResponse({ status: "FAILURE", message: "Too late to cancel.", data: null }, 400);
  await open("/booking?id=758&type=PACKAGE", "Trip 79");
  await press("Cancel booking");
  expect(await screen.findByText("₹9,450")).toBeTruthy();
  expect(screen.getByText("₹0")).toBeTruthy();
  await press("Yes, cancel booking");
  expect(await screen.findByText("Too late to cancel.")).toBeTruthy();
  expect(calls("/customer/packages/bookings/758/cancel")).toHaveLength(2);
});

test("only an unpaid booking that is still held can be paid", async () => {
  const load = async (change: object) => {
    details = hotel(change);
    return (await getBooking({ id: "1", type: "HOTEL", invoiceKind: null })).payment.canPay;
  };
  await expect(load({ status: "PENDING", payment: { paymentAllowed: true } })).resolves.toBe(true);
  await expect(load({ status: "EXPIRED", payment: { paymentAllowed: true } })).resolves.toBe(false);
  await expect(load({ status: "CONFIRMED", payment: { paymentAllowed: true, payableNowType: "BALANCE_PAYMENT" } })).resolves.toBe(false);
});

test("a package's papers have their own addresses", async () => {
  const { documents } = await getBooking({ id: "758", type: "PACKAGE", invoiceKind: "FINAL" });
  expect(documents.map(({ path }) => path)).toEqual([
    "/booking/package/758/voucher",
    "/packages/bookings/758/tax-invoice/pdf?kind=FINAL",
  ]);
});
