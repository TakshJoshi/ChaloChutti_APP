import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { addDays, startOfToday, toIsoDay } from "@/modules/search/dates";

import { jsonResponse } from "../test-utils/auth";
import { preview } from "../test-utils/preview";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const checkIn = toIsoDay(addDays(startOfToday(), 10));
const checkOut = toIsoDay(addDays(startOfToday(), 12));
const url = `/hotel-details?hotelId=h1&name=Hotel%20One&type=CITY&value=Dalhousie&checkIn=${checkIn}&checkOut=${checkOut}&rooms=2&adults=7&children=1&childAges=5`;

const plan = (id: string, price: number, extra = {}) => ({
  ratePlanId: id,
  planName: id,
  mealPlanType: `Plan ${id}`,
  inclusions: ["Breakfast"],
  highlights: ["Non-Refundable"],
  pricing: { discountedPrice: price, taxes: 100, finalPayable: price * 2 + 200, strikeThroughPrice: null },
  availability: { available: true, effectiveRooms: 3 },
  ...extra,
});

const info = () => ({
  effectiveRooms: 3,
  hotelInfo: {
    id: "h1",
    name: "Hotel One",
    starRating: 3,
    address: "Mall Road",
    city: "Dalhousie",
    checkInTime: "14:00",
    checkOutTime: "00:30",
    images: ["https://x.test/a.jpg", "https://x.test/tour.mp4", "https://x.test/b.jpg"],
  },
  hotelAmenities: { amenities: ["A", "B", "C", "D", "E", "F", "G", "G"].map((label) => ({ label: `Amenity ${label}` })) },
  hotelPolicy: {
    cancellation: { cancellationText: "Free cancellation till 7 days before check-in." },
    guestProfile: { unmarriedCouplesAllowed: true, below18Allowed: null },
    identityProof: { acceptableIdProofs: ["AADHAR", "PASSPORT"] },
    petPolicy: { petsAllowed: false },
  },
  rooms: [
    { roomId: "r1", roomName: "Suite", roomDetails: { view: "NO_VIEW", roomSizeSqFt: 300 }, ratePlans: [plan("s", 9000)] },
    {
      roomId: "r2",
      roomName: "Deluxe",
      roomDetails: { view: "VALLEY", bedType: "Double Bed" },
      ratePlans: [plan("d2", 6000), plan("d1", 5000), plan("free", 0), plan("full", 100, { availability: { available: false } })],
    },
    { roomId: "r3", roomName: "Sold out room", ratePlans: [] },
  ],
});

let answer: () => ReturnType<typeof jsonResponse>;
let reviews: (page: string | null) => ReturnType<typeof jsonResponse>;

const infoCalls = () =>
  fetchMock.mock.calls.map(([called]) => new URL(called as string)).filter(({ pathname }) => pathname.endsWith("/h1/info"));

const open = async (text: string) => {
  await renderRouter("./src/app", { initialUrl: url });
  // The first screen only appears once the splash screen's minimum time is over.
  await screen.findByText(text, {}, { timeout: 3000 });
};

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  answer = () => jsonResponse(info());
  reviews = () => jsonResponse({ data: { items: [], totalElements: 0 } });
  fetchMock.mockImplementation(async (called: string) => {
    const { pathname, searchParams } = new URL(called);
    if (pathname.endsWith("/info")) return answer();
    if (pathname.endsWith("/reviews/summary")) return jsonResponse({ data: { ratingsCount: 0 } });
    if (pathname.endsWith("/reviews")) return reviews(searchParams.get("page"));
    if (pathname.endsWith("/hotels/preview")) return jsonResponse(preview());
    return jsonResponse({});
  });
});

test("sends the stay and shows bookable rooms, cheapest first", async () => {
  await open("Hotel One");
  const params = infoCalls()[0].searchParams;
  expect(Object.fromEntries(params)).toEqual({ checkIn, checkOut, rooms: "2", adults: "7", children: "1", childAge: "5" });

  const reserve = screen.getAllByLabelText(/^Reserve /).map((button) => button.props.accessibilityLabel);
  expect(reserve).toEqual(["Reserve Deluxe, Plan d1", "Reserve Deluxe, Plan d2", "Reserve Suite, Plan s"]);
  expect(screen.queryByText("Sold out room")).toBeNull();
  expect(screen.getAllByText("for 3 rooms")).toHaveLength(3);
  expect(screen.getByText("₹10,200 total for 2 nights")).toBeTruthy();
  expect(screen.getByText("Double Bed · Valley view")).toBeTruthy();
  expect(screen.getByText("300 sq ft")).toBeTruthy();
});

test("shows policies, times, amenities and only real photos", async () => {
  await open("Hotel One");
  expect(screen.getByText("Free cancellation till 7 days before check-in.")).toBeTruthy();
  expect(screen.getByText("Unmarried couples allowed")).toBeTruthy();
  expect(screen.queryByText(/Guests under 18/)).toBeNull();
  expect(screen.getByText("Aadhaar, Passport")).toBeTruthy();
  expect(screen.getByText("2:00 PM")).toBeTruthy();
  expect(screen.getByText("12:30 AM")).toBeTruthy();

  expect(screen.queryByText("Amenity G")).toBeNull();
  await fireEvent.press(screen.getByText("Show all 7 amenities"));
  expect(screen.getByText("Amenity G")).toBeTruthy();

  await fireEvent.press(screen.getByText("View 2 photos"));
  expect(screen.getByLabelText("Photo 2 of 2")).toBeTruthy();
});

test("Reserve leads to a review of the chosen room and stay", async () => {
  await open("Hotel One");
  await fireEvent.press(screen.getByLabelText("Reserve Deluxe, Plan d1"));
  expect(await screen.findByText("After 2:00 PM")).toBeTruthy();
  expect(screen).toHavePathname("/review-stay");
  expect(screen).toHaveSearchParams(
    expect.objectContaining({ hotelId: "h1", roomId: "r2", ratePlanId: "d1", checkIn, checkOut, childAges: "5" }),
  );
});

test("with no rooms, the stay can be changed", async () => {
  answer = () => jsonResponse({ ...info(), rooms: [] });
  await open("No rooms for this stay");
  expect(screen.queryByText("See rooms")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Change dates or guests" }));
  await fireEvent.press(screen.getByLabelText("Travellers: 2 rooms, 8 guests"));
  await fireEvent.press(screen.getByLabelText("Decrease adults"));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  answer = () => jsonResponse(info());
  await fireEvent.press(screen.getByRole("button", { name: "Update" }));
  expect(await screen.findByText("Deluxe")).toBeTruthy();
  expect(infoCalls().at(-1)!.searchParams.get("adults")).toBe("6");
});

test("reviews load page by page, and a failure doesn't hide the rooms", async () => {
  reviews = () => jsonResponse({ message: "Reviews are down" }, 400);
  await open("Hotel One");
  expect(await screen.findByText("Could not load reviews. Reviews are down")).toBeTruthy();
  expect(screen.getByText("Deluxe")).toBeTruthy();

  reviews = (page) =>
    jsonResponse({
      data: { totalElements: 6, items: [{ id: `v${page}`, overallRating: 4, reviewerName: `Guest ${page}`, title: "Good", reviewText: "Good" }] },
    });
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Guest 0")).toBeTruthy();
  expect(screen.getAllByText("Good")).toHaveLength(1);
  await fireEvent.press(screen.getByRole("button", { name: "Show more reviews" }));
  expect(await screen.findByText("Guest 1")).toBeTruthy();
  await waitFor(() => expect(screen.queryByText("Show more reviews")).toBeNull());
});

test("a failed load shows why and can be retried", async () => {
  answer = () => jsonResponse({ message: "Hotel is off" }, 400);
  await open("Hotel is off");
  answer = () => jsonResponse(info());
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Hotel One")).toBeTruthy();
});

test("the hotel can be saved and removed", async () => {
  await open("Hotel One");
  await act(() => fireEvent.press(screen.getByLabelText("Save Hotel One")));
  await act(() => fireEvent.press(screen.getByLabelText("Remove Hotel One")));
  expect(screen.getByLabelText("Save Hotel One")).toBeTruthy();
});
