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
  hotelCategorySummary: "4 Star, 3 Star, 2 Star Hotels",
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
    { itineraryDayId: 901, dayNumber: 1, city: "Dalhousie", description: "Arrive.", hotelIds: [74], transferIds: [557], activityIds: [] },
    { itineraryDayId: 902, dayNumber: 2, city: "Dalhousie", description: "Explore.", hotelIds: [74], transferIds: [557], activityIds: [84] },
    { itineraryDayId: 903, dayNumber: 3, city: "Amritsar", description: "Go home.", hotelIds: [], transferIds: [], activityIds: [] },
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
  expect(screen.getByText("Total ₹22,995")).toBeTruthy();
  expect(screen.getByText("•  2 to 4-star hotels")).toBeTruthy();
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
  expect(screen.getByText("2N Dalhousie")).toBeTruthy();
  const day = (number: number) => formatWeekday(addDays(startOfToday(), 19 + number));
  expect(screen.getByText(`Dalhousie · ${day(1)}`)).toBeTruthy();
  expect(screen.getByText("Included: Transfer · Hotel · 1 activity")).toBeTruthy();
  expect(screen.getAllByText("Private Dzire · 4 seats · AC")).toHaveLength(2);
  expect(screen.getByText("Deluxe Room")).toBeTruthy();
  expect(screen.getByText("Lake & forest")).toBeTruthy();
  // Worked out from the stay: it goes on, then ends, with breakfast both mornings.
  expect(screen.getByText(/Your stay at Pax Hotel continues/)).toBeTruthy();
  expect(screen.getAllByText(/Breakfast at Pax Hotel/)).toHaveLength(2);
  expect(screen.getAllByText(/Check out from Pax Hotel/)).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Go to day 3" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "1 Hotel" }));
  expect(screen.getAllByText("Pax Hotel")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Go to day 3" })).toBeNull();
  await fireEvent.press(screen.getByRole("tab", { name: "Car" }));
  expect(screen.getByText("Sightseeing points: 1")).toBeTruthy();
});

describe("changing a package", () => {
  const changed = (total: number, { hotel = {}, added = false } = {}) => {
    const next = details(hotel);
    const { masters, itinerary } = next;
    return {
      ...next,
      packageInstanceId: 252,
      pricing: { ...next.pricing, finalPrice: total },
      masters: { ...masters, activities: [...masters.activities, ...(added ? [{ activityId: 42, title: "Zipline", default: false }] : [])] },
      itinerary: itinerary.map((day, index) => (added && index === 0 ? { ...day, activityIds: [42] } : day)),
    };
  };
  const plan = (ratePlanId: string, finalPayable: number, markupAmount = 0) => ({
    roomId: `r${ratePlanId}`,
    roomName: `Room ${ratePlanId}`,
    ratePlans: [{ ratePlanId, mealPlanType: "Breakfast", pricing: { finalPayable, markupAmount }, availability: { available: true } }],
  });
  const answers: Record<string, () => unknown> = {
    "/hotel/options": () => ({
      hotels: [
        { hotelInfo: { id: "h2", name: "Greenwood Villa", starRating: 4, city: "Dalhousie" }, rooms: [plan("7", 6000)] },
        { hotelInfo: { id: "u74", name: "Pax Hotel", starRating: 3 }, rooms: [plan("181", 4000, 1000)] },
      ],
    }),
    "/hotel/h2/details": () => ({ rooms: [plan("7", 9000), plan("8", 12000)] }),
    "/24/transfers": () => ({
      data: {
        options: [
          { id: 501, vehicleName: "SEDAN", maxPax: 4, finalPrice: 20000 },
          { id: 502, vehicleName: "SUV", maxPax: 6, finalPrice: 30000 },
          { id: 503, vehicleName: "MINI_BIKE", maxPax: 1, finalPrice: 500 },
        ],
      },
    }),
    "/activity/options": () => ({
      activities: [
        { activityId: 63, title: "Zipline", durationHours: 1, finalPrice: 2500 },
        { activityId: 64, title: "Khajjiar Day", finalPrice: 100 },
      ],
    }),
  };
  let update: () => unknown;
  const openPackage = async () => {
    const original = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: unknown) => {
      const path = Object.keys(answers).find((end) => url.endsWith(end));
      if (path) return jsonResponse(answers[path]());
      if (url.endsWith("/package/update")) return update();
      if (url.endsWith("/instance-details")) return jsonResponse(changed(25095));
      return original(url, init);
    });
    // Every price before tax goes up by 5%.
    detail = () => {
      const plain = details();
      return { ...plain, pricing: { ...plain.pricing, summary: { packageGstPercent: 5 } } };
    };
    await open("/package-details", "Trip 24", { packageId: "24" });
  };

  test("another hotel: its price, its rooms, and the booking that follows", async () => {
    update = () => jsonResponse(changed(28245, { hotel: { hotelName: "Greenwood Villa", hotelUuid: "h2" } }));
    await openPackage();
    await press("Change hotel or room");
    // 6000 against 5000 with markup, plus 5% tax.
    expect(await screen.findByText("+₹1,050")).toBeTruthy();
    expect(screen.getAllByText("SELECTED")).toHaveLength(2);
    await press("See rooms at Greenwood Villa");
    // The hotel's own prices here aren't the package's, so only the known one is shown.
    expect(await screen.findByText("New price shows after you select")).toBeTruthy();
    expect(screen.getByText("+₹1,050")).toBeTruthy();
    await press("Select Room 8, Breakfast");

    expect(await screen.findByText("You're now staying at Greenwood Villa. The price went up by ₹5,250.")).toBeTruthy();
    expect(bodies("/package/update")[0]).toEqual({
      packageId: 24,
      packageInstanceId: null,
      itineraryDayId: 901,
      travelDate: date,
      rooms: [{ adults: 2, children: 0, childAges: [] }],
      hotelUpdate: { hotelId: "h2", roomId: "r8", ratePlanId: 8 },
    });
    expect(screen.getByText("Total ₹28,245 for 2 guests")).toBeTruthy();
    expect(screen).toHaveSearchParams({ ...params, packageId: "24", instanceId: "252" });

    await press("Book now");
    await screen.findByText("Price breakdown");
    expect(bodies("/24/preview")[0]).toMatchObject({ customerPackageId: 252 });
  });

  test("a car has to fit everyone", async () => {
    update = () => jsonResponse(changed(33495));
    await openPackage();
    await fireEvent.press(screen.getByRole("tab", { name: "Car" }));
    await press("Change car");
    expect(await screen.findByText("+₹10,500")).toBeTruthy();
    expect(screen.queryByText("Mini Bike")).toBeNull();
    expect(screen.getByText("Sedan")).toBeTruthy();
    await press("Select SUV");
    await screen.findByText(/You're now travelling by SUV\./);
    expect(bodies("/package/update")[0]).toMatchObject({ transferUpdate: { transferId: 557, transferOptionId: 502 } });
  });

  test("an activity can be added, removed, and everything undone", async () => {
    update = () => jsonResponse(changed(25620, { added: true }));
    await openPackage();
    await fireEvent.press(screen.getAllByText("ADD TO DAY")[0]);
    expect(await screen.findByText("+₹2,625")).toBeTruthy();
    // Already in the plan.
    expect(screen.queryByRole("button", { name: "Add Khajjiar Day" })).toBeNull();
    await press("Add Zipline");
    expect(await screen.findByText("Added by you")).toBeTruthy();
    expect(bodies("/package/update")[0]).toMatchObject({ activityUpdate: { addActivityIds: [63] } });

    update = () => jsonResponse(changed(22995));
    await press("Remove Zipline");
    expect(await screen.findByText("Zipline was removed. The price went down by ₹2,625.")).toBeTruthy();
    expect(bodies("/package/update")[1]).toMatchObject({ packageInstanceId: 252, activityUpdate: { removeActivityIds: [42] } });
    await press("Undo all");
    expect(await screen.findByText("Your changes were undone.")).toBeTruthy();
    expect(screen.queryByText("You have changed this package.")).toBeNull();
  });

  test("a refused change says why and leaves the package as it was", async () => {
    update = () => jsonResponse({ status: "FAILURE", message: "That car is taken.", data: null }, 400);
    await openPackage();
    await fireEvent.press(screen.getByRole("tab", { name: "Car" }));
    await press("Change car");
    await screen.findByText("+₹10,500");
    await press("Select SUV");
    expect(await screen.findByText("That car is taken.")).toBeTruthy();
    expect(screen.getByText("Total ₹22,995 for 2 guests")).toBeTruthy();
  });

  test("a changed package is loaded with its changes", async () => {
    await openPackage();
    await open("/package-details", "You have changed this package.", { packageId: "24", instanceId: "252" });
    expect(bodies("/instance-details")[0]).toMatchObject({ packageId: 24, packageInstanceId: 252, travelDate: date });
  });
});

test("a package whose hotel is full can't be booked at its lower price", async () => {
  // This is what the server sends then: the hotel without an ID or room.
  detail = () => details({ hotelUuid: null, room: { roomId: null, ratePlanId: null } });
  await open("/package-details", "Not available on this date", { packageId: "24" });
  expect(screen.getByText(/No hotel is free on day 1, 2\./)).toBeTruthy();
  expect(screen.queryByText("Book now")).toBeNull();
  expect(screen.queryByText(/22,995/)).toBeNull();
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
  await press("Book now");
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
