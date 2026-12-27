import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { toIsoDay } from "@/modules/search/dates";
import { travellerLimits, withinLimits } from "@/modules/search/travellers";

import { jsonResponse } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const hotel = {
  hotelId: "h1",
  hotelName: "Pax Hotel ARK",
  city: "Dalhousie",
  starRating: 4,
  userRating: 5,
  hotelCoverImage: "https://example.com/a.jpg",
  finalPrice: 104200,
};

async function openHome() {
  await renderRouter("./src/app", { initialUrl: "/" });
  // The first screen only appears once the splash screen's minimum time is over.
  await screen.findByText("Popular hotels", {}, { timeout: 3000 });
}

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) =>
    jsonResponse(url.includes("/hotels/") ? { hotels: [hotel] } : { packages: [] }),
  );
});

test("shows hotels from the API and leaves out an empty packages section", async () => {
  await openHome();
  expect(await screen.findByText("Pax Hotel ARK")).toBeTruthy();
  expect(screen.getByText("5.0")).toBeTruthy();
  expect(screen.getByText(/₹1,04,200/)).toBeTruthy();
  await waitFor(() => expect(screen.queryByText("Holiday packages")).toBeNull());
});

test("the heart saves and removes a hotel", async () => {
  await openHome();
  await fireEvent.press(await screen.findByLabelText("Save Pax Hotel ARK"));
  expect(screen.getByLabelText("Remove Pax Hotel ARK")).toBeTruthy();
  await act(() => fireEvent.press(screen.getByLabelText("Remove Pax Hotel ARK")));
  expect(screen.getByLabelText("Save Pax Hotel ARK")).toBeTruthy();
});

test("hotel search passes the chosen stay to the results screen", async () => {
  await openHome();
  await fireEvent.press(screen.getByRole("button", { name: "Search Hotels" }));
  await waitFor(() => expect(screen).toHavePathname("/hotels"));
  const checkIn = new Date();
  const checkOut = new Date();
  checkOut.setDate(checkOut.getDate() + 1);
  expect(screen).toHaveSearchParams({
    type: "CITY",
    value: "Dalhousie",
    checkIn: toIsoDay(checkIn),
    checkOut: toIsoDay(checkOut),
    rooms: "1",
    adults: "2",
    children: "0",
  });
});

test("a child needs an age before the travellers are accepted", async () => {
  await openHome();
  await fireEvent.press(screen.getByLabelText("Travellers: 1 room, 2 guests"));
  await fireEvent.press(screen.getByLabelText("Increase children"));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByText("Select an age for child 1")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Child 1, age 6"));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(await screen.findByLabelText("Travellers: 1 room, 3 guests")).toBeTruthy();
});

test("traveller counts stay within the limits", () => {
  const value = { rooms: 3, adults: 1, childAges: [1, 2, 3, 4] };
  expect(withinLimits(value, travellerLimits.packages)).toEqual({ rooms: 3, adults: 3, childAges: [1, 2, 3] });
  expect(withinLimits(value, travellerLimits.hotels)).toEqual({ rooms: 3, adults: 3, childAges: [1, 2, 3, 4] });
});
