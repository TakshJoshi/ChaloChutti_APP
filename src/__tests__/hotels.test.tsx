import { fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { addDays, startOfToday, toIsoDay } from "@/modules/search/dates";
import { hotelSearchParams, readHotelSearch } from "@/modules/search/hotel-search";

import { jsonResponse } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const checkIn = toIsoDay(addDays(startOfToday(), 10));
const checkOut = toIsoDay(addDays(startOfToday(), 12));
const stay = `checkIn=${checkIn}&checkOut=${checkOut}&rooms=2&adults=4&children=2&childAges=5,9`;

const hotel = (id: string, extra = {}) => ({
  hotelId: id,
  hotelName: `Hotel ${id}`,
  city: "Dalhousie",
  location: "Mall Road",
  starRating: 3,
  propertyType: "HOTEL",
  discountedPrice: 4000,
  taxes: 200,
  effectiveRooms: 2,
  ...extra,
});

type Page = { hotels: object[]; totalHotels?: number; hasMore?: boolean };
let answer: (params: URLSearchParams) => Page;

/** Query strings of the hotel searches made so far. */
const searches = () =>
  fetchMock.mock.calls
    .map(([url]) => new URL(url as string))
    .filter((url) => url.pathname.endsWith("/hotels/search/results"))
    .map((url) => url.searchParams);
const lastSearch = () => searches().at(-1)!;

const open = async (query: string, text: string | RegExp) => {
  await renderRouter("./src/app", { initialUrl: `/hotels${query}` });
  // The first screen only appears once the splash screen's minimum time is over.
  await screen.findByText(text, {}, { timeout: 3000 });
};

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  answer = () => ({ hotels: [hotel("A")], totalHotels: 1, hasMore: false });
  fetchMock.mockImplementation(async (url: string) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("/search/results")) return jsonResponse(answer(searchParams));
    if (pathname.endsWith("/hotels/recommendations"))
      return jsonResponse({ hotels: [{ hotelId: "P", hotelName: "Popular P", city: "Shillong", finalPrice: 900 }] });
    return jsonResponse({ packages: [] });
  });
});

test("sends the whole stay and shows the price for all rooms", async () => {
  await open(`?type=CITY&value=Dalhousie&${stay}`, "Hotel A");
  const params = lastSearch();
  expect(Object.fromEntries(params)).toMatchObject({
    type: "CITY",
    value: "Dalhousie",
    checkIn,
    checkOut,
    rooms: "2",
    adults: "4",
    children: "2",
    sort: "POPULARITY",
    page: "0",
  });
  expect(params.getAll("childAge")).toEqual(["5", "9"]);
  expect(screen.getByText("1 property")).toBeTruthy();
  expect(screen.getByText("2 rooms · 6 guests")).toBeTruthy();
  expect(screen.getByText("for 2 rooms")).toBeTruthy();
  expect(screen.getByText("+ ₹200 taxes & fees")).toBeTruthy();
});

test("a hotel searched by name uses its ID and skips empty pages", async () => {
  answer = (params) =>
    params.get("page") === "0"
      ? { hotels: [], totalHotels: 11, hasMore: true }
      : { hotels: [hotel("B")], totalHotels: 11, hasMore: false };
  await open(`?type=HOTEL&value=Hotel%20B&hotelId=B&${stay}`, "1 property");
  expect(lastSearch().get("value")).toBe("B");
  expect(lastSearch().has("sort")).toBe(false);
  expect(searches().map((params) => params.get("page"))).toEqual(["0", "1"]);
});

test("filters and sort order go to the API and can be cleared", async () => {
  answer = (params) =>
    params.has("minPrice") ? { hotels: [], totalHotels: 0 } : { hotels: [hotel("A")], totalHotels: 1 };
  await open(`?type=CITY&value=Dalhousie&${stay}`, "Hotel A");

  await fireEvent.press(screen.getByLabelText("Sort by: Popularity"));
  await fireEvent.press(screen.getByRole("radio", { name: "Price: Low to High" }));
  await waitFor(() => expect(lastSearch().get("sort")).toBe("PRICE_ASC"));

  await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "5 star" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "4 star" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Resort" }));
  await fireEvent.press(screen.getByRole("radio", { name: "₹2,000–₹4,999" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Show 0 properties" }));
  expect(lastSearch().getAll("starRating")).toEqual(["4", "5"]);
  expect(lastSearch().get("propertyType")).toBe("RESORT");
  expect(lastSearch().get("minPrice")).toBe("2000");

  expect(screen.getByRole("button", { name: "Filters (4)" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
  expect(await screen.findByText("Hotel A")).toBeTruthy();
});

test("editing the search replaces the hotel, and searches again", async () => {
  await open(`?type=HOTEL&value=Hotel%20A&hotelId=A&${stay}`, "1 property");
  await fireEvent.press(screen.getByRole("button", { name: "Edit search" }));
  await fireEvent.press(screen.getByLabelText("Destination: Hotel A"));
  await fireEvent.press(screen.getByRole("button", { name: "Jaipur" }));
  await fireEvent.press(screen.getByRole("button", { name: "Search Hotels" }));
  expect(await screen.findByText("Hotels in Jaipur")).toBeTruthy();
  await waitFor(() => expect(lastSearch().get("value")).toBe("Jaipur"));
  expect(lastSearch().get("type")).toBe("CITY");
  expect(lastSearch().get("checkIn")).toBe(checkIn);
  expect(lastSearch().getAll("childAge")).toEqual(["5", "9"]);
});

test("a failed search shows why and can be retried", async () => {
  fetchMock.mockImplementation(async () => jsonResponse({ message: "Not today" }, 400));
  await open(`?type=CITY&value=Dalhousie&${stay}`, "Not today");
  fetchMock.mockImplementation(async () => jsonResponse({ hotels: [hotel("A")], totalHotels: 1 }));
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Hotel A")).toBeTruthy();
});

test("without a place it lists popular hotels instead of searching", async () => {
  await open("", "Popular P");
  expect(searches()).toHaveLength(0);
});

test("View Details opens the chosen hotel", async () => {
  await open(`?type=CITY&value=Dalhousie&${stay}`, "Hotel A");
  await fireEvent.press(screen.getByLabelText("View details for Hotel A"));
  await waitFor(() => expect(screen).toHavePathname("/hotel-details"));
});

test("missing or past dates become tonight", () => {
  const today = startOfToday();
  const past = readHotelSearch({ value: "Dalhousie", checkIn: "2020-01-01", checkOut: "2020-01-02" })!;
  expect(hotelSearchParams(past)).toMatchObject({
    checkIn: toIsoDay(today),
    checkOut: toIsoDay(addDays(today, 1)),
    rooms: "1",
    adults: "2",
  });
  expect(readHotelSearch({ value: " " })).toBeNull();
});
