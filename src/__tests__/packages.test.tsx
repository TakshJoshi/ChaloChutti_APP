import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { signIn, signOut } from "@/modules/auth/session";
import { plainText } from "@/modules/packages/package-details";
import { splitRooms } from "@/modules/packages/package-results";
import { addDays, formatWeekday, startOfToday, toIsoDay } from "@/modules/search/dates";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const date = toIsoDay(addDays(startOfToday(), 20));
const params = { from: "Chandigarh", fromCityId: "25", to: "Dalhousie", toCityId: "9", date, rooms: "1", adults: "2", children: "0" };

const row = (id: number, extra = {}) => ({
  packageId: id,
  packageName: `Trip  ${id}`,
  durationDays: 3,
  durationNights: 2,
  destinations: [{ destinationName: "Dalhousie", nights: 2 }],
  cityActivities: [{ activityNames: ["Khajjiar"] }],
  hasIntercityTransfer: true,
  hotelCategorySummary: "3 Star Hotels",
  totalPricePerAdult: 11497.5,
  totalPrice: 22995,
  ...extra,
});

const room = { roomId: 107, ratePlanId: 181, roomType: "Deluxe Room", mealPlanType: "Breakfast Included" };
const details = (hotel = {}) => ({
  packageInstanceId: null,
  packageInfo: { packageName: "Trip 24", durationDays: 3, durationNights: 2, destinations: [{ city: "Dalhousie", nights: 2 }] },
  images: [{ url: "https://x.test/a.jpg" }],
  pricing: { originalPrice: 22995, discountPercentage: 0, taxAmount: 0, finalPrice: 22995 },
  masters: {
    hotels: [{ hotelId: 74, hotelUuid: "u74", hotelName: "Pax Hotel", starRating: 3, nights: 2, room, ...hotel }],
    transfers: [{ transferId: 557, transferOptionId: 501, category: "Amritsar to Dalhousie", vehicle: { name: "Dzire", seats: 4, ac: true } }],
    activities: [{ activityId: 84, title: "Khajjiar day", durationHours: 8, description: "<p>Lake &amp; forest</p>" }],
  },
  itinerary: [
    { dayNumber: 1, city: "Dalhousie", description: "Arrive.", hotelIds: [74], transferIds: [557], activityIds: [] },
    { dayNumber: 2, city: "Dalhousie", description: "Explore.", hotelIds: [74], transferIds: [557], activityIds: [84] },
    { dayNumber: 3, city: "Amritsar", description: "Go home.", hotelIds: [], transferIds: [], activityIds: [] },
  ],
  policies: { cancellationPolicy: null },
});
const preview = (options = {}) => ({
  pricing: { originalPrice: 22995, discountPercentage: 0, taxAmount: 0, finalPrice: 22995 },
  paymentOptions: {
    allowPartialPayment: true,
    partialPaymentEligible: true,
    payToBookAmount: 9870,
    balanceAmount: 13125,
    balanceDueDate: "2027-01-14",
    ...options,
  },
  cancellationPolicyInfo: {
    phases: [
      { label: "Till 14 Jan 2027\n₹9,870", cancellationFee: 9870, nonRefundable: false },
      { label: "From 18 Jan 2027 onwards\nNo Refund", cancellationFee: null, nonRefundable: true },
    ],
    notes: ["Taxes are extra."],
  },
});

let list: () => unknown;
let detail: () => unknown;
let quote: () => unknown;

const bodies = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => (url as string).endsWith(path)).map(([, { body }]) => JSON.parse(body));
const open = async (path: string, text: string, extra = {}) => {
  await renderRouter("./src/app", { initialUrl: `${path}?${new URLSearchParams({ ...params, ...extra })}` });
  await screen.findByText(text, {}, { timeout: 3000 });
};
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  list = () => ({ packages: [row(24)], totalPackages: 1, hasMore: false });
  detail = () => details();
  quote = () => preview();
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/listpackage")) return jsonResponse(list());
    if (url.endsWith("/24/details")) return jsonResponse(detail());
    if (url.endsWith("/24/preview")) return jsonResponse(quote());
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles: ["CUSTOMER"] }) });
    return jsonResponse({});
  });
});
afterEach(async () => {
  await act(() => signOut());
});

test("searches by destination and shows both prices", async () => {
  await open("/packages", "1 package");
  // The server reads the destination from `departureCityId`.
  expect(bodies("/listpackage")[0]).toMatchObject({
    departureCityId: 9,
    cityId: 25,
    travelDate: date,
    rooms: [{ adults: 2, children: 0, childAges: [] }],
    sort: "PRICE_LOW_TO_HIGH",
    page: 0,
  });
  expect(screen.getByText("Trip 24")).toBeTruthy();
  expect(screen.getByText("₹11,498")).toBeTruthy();
  expect(screen.getByText("₹22,995 total for 2 guests")).toBeTruthy();
  expect(screen.getByText("3 Star Hotels · Transfers")).toBeTruthy();
});

test("filters and sorting are sent to the server and can be cleared", async () => {
  await open("/packages", "1 package");
  list = () => ({ packages: [], totalPackages: 0 });
  await press("Filters");
  await fireEvent.press(screen.getByLabelText("₹25,000–₹49,999"));
  await fireEvent.press(screen.getByLabelText("4–6 nights"));
  await fireEvent.press(screen.getByLabelText("4 star"));
  await fireEvent.press(await screen.findByRole("button", { name: "Show 0 packages" }));
  expect(bodies("/listpackage").at(-1)).toMatchObject({ minBudget: 25000, maxBudget: 49999.99, minDuration: 4, maxDuration: 6, starRatings: [4] });

  list = () => ({ packages: [row(24)], totalPackages: 1 });
  await press("Clear filters");
  expect(await screen.findByText("1 package")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Sort by: Price: Low to High"));
  await fireEvent.press(screen.getByLabelText("Longest first"));
  await waitFor(() => expect(bodies("/listpackage").at(-1).sort).toBe("DURATION_HIGH_TO_LOW"));
});

test("no packages on a date suggests a later one", async () => {
  list = () => ({ packages: [], totalPackages: 0 });
  await open("/packages", "No packages available");
  expect(screen.getByText("Try a later departure date or another destination.")).toBeTruthy();
});

test("the package page shows each day's plan", async () => {
  await open("/package-details", "Trip 24", { packageId: "24" });
  expect(screen.getByText("Dalhousie (2N)")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Itinerary" }));
  expect(screen.getByText("3-star · 2 nights · Deluxe Room · Breakfast Included")).toBeTruthy();
  expect(screen.getByText("Dzire · 4 seats · AC")).toBeTruthy();
  await press("Day 2");
  expect(screen.getByText("Your stay continues here")).toBeTruthy();
  expect(screen.getByText("Lake & forest")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Summary" }));
  expect(screen.getByText(`Day 3 · ${formatWeekday(addDays(startOfToday(), 22))} · Amritsar`)).toBeTruthy();
});

test("a package whose hotel is full can't be booked at its lower price", async () => {
  // This is what the server sends then: the hotel without an ID or room.
  detail = () => details({ hotelUuid: null, room: { roomId: null, ratePlanId: null } });
  await open("/package-details", "Not available on this date", { packageId: "24" });
  expect(screen.getByText(/No hotel is free on day 1, 2\./)).toBeTruthy();
  expect(screen.queryByText("Review package")).toBeNull();
  expect(screen.queryByText("₹22,995")).toBeNull();
});

test("a hotel that fills up before the review stops the booking", async () => {
  detail = () => details({ hotelUuid: null });
  await open("/review-package", "Could not load your booking", { packageId: "24" });
  expect(screen.getByText(/No hotel is free/)).toBeTruthy();
  expect(bodies("/24/preview")).toHaveLength(0);
});

test("from package to payment, with each part booked once", async () => {
  await act(() => signIn("temp", "123456"));
  await open("/package-details", "Trip 24", { packageId: "24" });
  await press("Review package");
  expect(await screen.findByText("₹9,870 charge")).toBeTruthy();
  expect(bodies("/24/preview")[0]).toMatchObject({
    packageId: 24,
    departureCityId: 9,
    travelDate: date,
    selectedComponents: {
      hotels: [{ dayNumber: 1, hotelId: 74, hotelUuid: "u74", roomId: 107, ratePlanId: 181 }],
      transfers: [{ transferId: 557, transferOptionId: 501 }],
      activities: [{ activityId: 84 }],
    },
  });
  expect(screen.getByText("Till 14 Jan 2027")).toBeTruthy();
  expect(screen.getByText("No refund")).toBeTruthy();
  expect(screen.getByText("Taxes are extra.")).toBeTruthy();
  expect(screen.getByText("₹13,125")).toBeTruthy();

  await press("Add guest details");
  await fireEvent.press(await screen.findByLabelText("Lead guest: Mr"));
  await fireEvent.changeText(screen.getByLabelText("First name"), "Dev");
  await fireEvent.changeText(screen.getByLabelText("Last name"), "Rao");
  await fireEvent.changeText(screen.getByLabelText("Email address"), "dev@example.com");
  await fireEvent.changeText(screen.getByLabelText("Mobile number"), "9876543210");
  await fireEvent.press(screen.getByLabelText(/^I agree/));
  await press("Continue to payment");
  expect(await screen.findByText("Mr Dev Rao · dev@example.com · +91 9876543210")).toBeTruthy();
  expect(screen.getAllByText("Trip 24").length).toBeGreaterThan(0);
  expect(screen).toHavePathname("/payment");
  expect(fetchMock.mock.calls.filter(([url]) => (url as string).includes("reserve"))).toHaveLength(0);
});

test("paying later is offered only when the server allows it", async () => {
  quote = () => preview({ partialPaymentEligible: false, payToBookAmount: null });
  await open("/review-package", "Price breakdown", { packageId: "24" });
  expect(screen.queryByText("Ways to pay")).toBeNull();
});

test("adults and children are spread over the rooms", () => {
  expect(splitRooms({ rooms: 2, adults: 5, childAges: [4, 9] })).toEqual([
    { adults: 3, children: 1, childAges: [9] },
    { adults: 2, children: 1, childAges: [4] },
  ]);
});

test("texts saved as HTML become plain lines", () => {
  expect(plainText("<ul><li>One</li><li>Two&nbsp;&lt;3</li></ul><p>Three<br>- Four</p>")).toBe("• One\n• Two <3\nThree\n• Four");
  expect(plainText(null)).toBe("");
});
