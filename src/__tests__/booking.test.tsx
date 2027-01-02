import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import { queryClient } from "@/lib/query-client";
import { signIn, signOut } from "@/modules/auth/session";
import { getQuote, readBookingChoice } from "@/modules/booking/quote";
import { addDays, startOfToday, toIsoDay } from "@/modules/search/dates";

import { jsonResponse, tokens } from "../test-utils/auth";
import { preview } from "../test-utils/preview";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const checkIn = toIsoDay(addDays(startOfToday(), 10));
const checkOut = toIsoDay(addDays(startOfToday(), 12));
const params = { hotelId: "h1", roomId: "r1", ratePlanId: "110", checkIn, checkOut, rooms: "1", adults: "2", children: "1", childAges: "5" };
const query = new URLSearchParams(params);

let answer: () => ReturnType<typeof jsonResponse>;
let roles: string[];

const callsTo = (path: string) => fetchMock.mock.calls.filter(([url]) => (url as string).endsWith(path));
const open = async (path: string, text: string) => {
  await renderRouter("./src/app", { initialUrl: `${path}?${query}` });
  await screen.findByText(text, {}, { timeout: 3000 });
};
const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => {
  queryClient.clear();
  fetchMock.mockReset();
  roles = ["CUSTOMER"];
  answer = () => jsonResponse(preview());
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith("/hotels/preview")) return answer();
    if (url.endsWith("/login/email")) return jsonResponse({ data: { tempToken: "temp" } });
    if (url.endsWith("/verify-otp")) return jsonResponse({ data: tokens({ roles }) });
    if (url.endsWith("/profile"))
      return jsonResponse({ data: { userId: 1, firstName: "Asha", lastName: "Rao", email: "asha@example.com", mobile: "+91 98765 43210" } });
    return jsonResponse({});
  });
});
afterEach(async () => {
  await act(() => signOut());
});

test("the review shows the server's dates, terms and price", async () => {
  await open("/review-stay", "Hotel One");
  const [, request] = callsTo("/hotels/preview")[0];
  expect(JSON.parse(request.body)).toEqual({
    hotelId: "h1",
    checkIn,
    checkOut,
    roomSelections: [{ roomId: "r1", ratePlanId: 110, quantity: 1, adults: 2, children: 1, childAges: [5] }],
    guestDetails: [],
  });
  expect(screen.getByText("After 2:00 PM")).toBeTruthy();
  expect(screen.getByText("2 nights · 1 room · 2 adults · 1 child")).toBeTruthy();
  expect(screen.getByText("More than 72 hours before check-in")).toBeTruthy();
  expect(screen.getByText("No refund")).toBeTruthy();
  expect(screen.getByText("−₹1,000")).toBeTruthy();
  expect(screen.getAllByText("₹9,450")).toHaveLength(2);
});

test("a room that is gone says so and can be retried", async () => {
  answer = () => jsonResponse({ message: "Room is sold out" }, 400);
  await open("/review-stay", "Room is sold out");
  answer = () => jsonResponse(preview());
  await press("Try again");
  expect(await screen.findByText("Hotel One")).toBeTruthy();
});

test("a guest fills in the details, signs in, and pays for the same booking", async () => {
  await open("/review-stay", "Hotel One");
  await press("Add guest details");
  await press("Continue to payment");
  expect(screen).toHavePathname("/guest-details");
  for (const message of ["Choose a title.", "Enter the first name.", "Enter a valid email address."])
    expect(screen.getByText(message)).toBeTruthy();

  await fireEvent.press(screen.getByLabelText("Lead guest: Ms"));
  await type("First name", "Mira ");
  await type("Last name", "Shah");
  await type("Email address", "mira@example.com");
  await type("Mobile number", "+91 98765 43210");
  expect(screen.getByLabelText("Mobile number").props.value).toBe("9876543210");
  await press("Continue to payment");
  expect(screen.getByText("Please agree to the terms to continue.")).toBeTruthy();
  expect(screen).toHavePathname("/guest-details");

  await fireEvent.press(screen.getByLabelText(/^I agree/));
  await press("Continue to payment");
  await screen.findByText("Sign in to pay");
  await press("Sign in");
  // The lead guest's email is ready for the OTP.
  expect((await screen.findByLabelText("Email address")).props.value).toBe("mira@example.com");
  await press("Get OTP");
  await fireEvent.changeText(await screen.findByLabelText("Verification code"), "123456");
  await press("Verify code");

  expect(await screen.findByText("Ms Mira Shah · mira@example.com · +91 9876543210")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Continue to pay" })).toBeTruthy();
  expect(screen).toHaveSearchParams(params);
  // Nothing gets reserved until the user asks for it.
  expect(callsTo("/bookings/reserve").concat(callsTo("/bookings/reserve-login"))).toHaveLength(0);
});

test("no more guests than are staying, and extra ones can be removed", async () => {
  await open("/guest-details", "Lead guest");
  await press("+ Add another guest");
  await press("+ Add another guest");
  expect(screen.queryByText("+ Add another guest")).toBeNull();
  await type("First name of guest 3", "Third");
  await type("Email address of guest 3", "nope");
  await press("Continue to payment");
  // The server needs an email and a mobile number for every guest.
  expect(screen.getAllByText("Enter a valid email address.")).toHaveLength(3);
  expect(screen.getAllByText("Enter a 10-digit mobile number.")).toHaveLength(3);
  await press("Remove guest 2");
  expect(screen.getByLabelText("First name of guest 2").props.value).toBe("Third");
});

test("GST details are checked only when wanted", async () => {
  await open("/guest-details", "Lead guest");
  await fireEvent.press(screen.getByLabelText("Add GST details (optional)"));
  await type("GSTIN", "22aaaaa0000a1z");
  await press("Continue to payment");
  expect(screen.getByText("Enter a valid 15-character GSTIN.")).toBeTruthy();
  await type("GSTIN", "22aaaaa0000a1z5");
  expect(screen.queryByText("Enter a valid 15-character GSTIN.")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Add GST details (optional)"));
  expect(screen.queryByText("Enter the company name.")).toBeNull();
});

test("a customer's own details are filled in once, and go when they sign out", async () => {
  await act(() => signIn("temp", "123456"));
  await open("/guest-details", "Lead guest");
  await waitFor(() => expect(screen.getByLabelText("First name").props.value).toBe("Asha"));
  expect(screen.getByLabelText("Email address").props.value).toBe("asha@example.com");
  expect(screen.getByLabelText("Mobile number").props.value).toBe("9876543210");
  await type("First name", "");
  await type("Last name", "");
  expect(screen.getByLabelText("First name").props.value).toBe("");
  await act(() => signOut());
  expect((await screen.findByLabelText("Email address")).props.value).toBe("");
});

test("a travel partner's own name is not filled in", async () => {
  roles = ["TRAVEL_AGENT_USER"];
  await act(() => signIn("temp", "123456"));
  await open("/guest-details", "Lead guest");
  // Home loads the profile for its account button.
  await waitFor(() => expect(queryClient.getQueryData(["profile"])).toBeTruthy());
  await act(async () => {});
  expect(screen.getByLabelText("First name").props.value).toBe("");
  expect(screen.queryByText("GST invoice")).toBeNull();
});

test("payment can't be opened without guest details", async () => {
  await act(() => signIn("temp", "123456"));
  await open("/payment", "Guest details needed");
  await press("Add guest details");
  expect(await screen.findByText("Lead guest")).toBeTruthy();
});

describe("getQuote", () => {
  const quote = (options: Parameters<typeof preview>[0]) => {
    answer = () => jsonResponse(preview(options));
    return getQuote(readBookingChoice(params)!);
  };

  test("leaves out a breakdown that contradicts the total", async () => {
    expect((await quote({ price: { finalPrice: 12000 } })).lines).toEqual([]);
  });
  test("takes the partner's commission off", async () => {
    const { lines, total } = await quote({ price: { agentNetCommission: 450, totalAmount: 9000 } });
    expect(total).toBe(9000);
    expect(lines.at(-1)).toEqual({ label: "Your commission after TDS", amount: -450 });
  });
  test("uses the hotel's words when the steps say nothing more", async () => {
    const always = [{ fromHours: 0, toHours: 9999, penaltyType: "PERCENTAGE", penaltyValue: 100 }];
    expect((await quote({ plan: { cancellationSlabs: always, cancellationText: "No refunds." } })).cancellation).toEqual({
      steps: [],
      note: "No refunds.",
    });
    expect((await quote({ plan: { cancellationSlabs: [], cancellationText: "", refundable: false } })).cancellation.note).toBe(
      "Non-refundable.",
    );
  });
  test("refuses a room without a price", async () => {
    await expect(quote({ price: { finalPrice: 0 } })).rejects.toThrow("no longer available");
  });
});
