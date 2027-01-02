import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { launchImageLibraryAsync } from "expo-image-picker";
import { renderRouter, screen } from "expo-router/testing-library";
import { Linking } from "react-native";

import { queryClient } from "@/lib/query-client";
import { signIn, signOut } from "@/modules/auth/session";
import { infoPages, type PageName } from "@/modules/info/pages";

import { jsonResponse, tokens } from "../test-utils/auth";

jest.mock("expo-secure-store", () => jest.requireActual("../test-utils/secure-store"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
let mockSize = 1000;
jest.mock("expo-file-system", () => ({
  File: class {
    size = mockSize;
  },
  Paths: {},
}));

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;
const openUrl = jest.spyOn(Linking, "openURL").mockResolvedValue();

let profile: object;
const calls = (method: string) => fetchMock.mock.calls.filter(([url, init]) => url.includes("/users/me") && init.method === method);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const open = async (path: string, text: string) => {
  await renderRouter("./src/app", { initialUrl: path });
  await screen.findByText(text, {}, { timeout: 3000 });
};

beforeEach(() => {
  queryClient.clear();
  mockSize = 1000;
  openUrl.mockClear();
  fetchMock.mockReset();
  profile = { email: "asha@example.com", firstName: "Asha", lastName: "Rao", mobile: "+919876543210", gender: null, dob: null };
  fetchMock.mockImplementation(async (url: string) =>
    jsonResponse({ data: url.endsWith("/verify-otp") ? tokens({ roles: ["CUSTOMER"] }) : profile }),
  );
});
afterEach(async () => {
  await act(() => signOut());
});

test("support and the information pages are there without signing in", async () => {
  await open("/profile", "Welcome to ChaloChutti");
  await press("24/7 Support");
  expect(openUrl).toHaveBeenCalledWith("tel:+919888325023");
  expect(screen.queryByText("Sign out")).toBeNull();
  await press("Contact us");
  expect(await screen.findByText("Get in touch")).toBeTruthy();
  await press("info@chalochutti.com");
  expect(openUrl).toHaveBeenLastCalledWith("mailto:info@chalochutti.com");
});

test.each(Object.keys(infoPages) as PageName[])("%s shows every section", async (page) => {
  await open(`/${page}`, infoPages[page].intro);
  for (const { title } of infoPages[page].sections) expect(screen.getAllByText(title).length).toBeGreaterThan(0);
});

test("the home page shows the user's first letter, which opens their account", async () => {
  await signIn("temp", "123456");
  const answer = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/users/me/profile") ? answer(url) : jsonResponse({ data: [] }),
  );
  await open("/", "A");
  await press("Open my account");
  expect(screen).toHavePathname("/profile");
  expect(await screen.findByText("Asha Rao")).toBeTruthy();
});

test("the profile is checked, saved and shown again", async () => {
  await signIn("temp", "123456");
  await open("/profile", "Asha Rao");
  await press("Edit profile");
  expect((await screen.findByLabelText("Mobile number")).props.value).toBe("9876543210");
  await fireEvent.changeText(screen.getByLabelText("Last name"), " ");
  await press("Save changes");
  expect(screen.getByText("Enter your last name.")).toBeTruthy();
  expect(calls("PUT")).toHaveLength(0);

  await fireEvent.changeText(screen.getByLabelText("Last name"), "Shah ");
  await fireEvent.press(screen.getByLabelText("Female"));
  profile = { ...profile, lastName: "Shah" };
  await press("Save changes");
  expect(await screen.findByText("Asha Shah")).toBeTruthy();
  // The date of birth was never chosen, so it isn't sent.
  expect(JSON.parse(calls("PUT")[0][1].body)).toEqual({ firstName: "Asha", lastName: "Shah", phoneNumber: "9876543210", gender: "FEMALE" });
});

test("a new photo is uploaded as a file, unless it is too big", async () => {
  await signIn("temp", "123456");
  await open("/edit-profile", "Personal details");
  const pick = jest.mocked(launchImageLibraryAsync);
  pick.mockResolvedValue({ canceled: true, assets: null });
  await press("Change photo");
  expect(calls("POST")).toHaveLength(0);

  pick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///a.jpg", width: 1, height: 1 }] });
  await press("Change photo");
  await waitFor(() => expect(calls("POST")).toHaveLength(1));
  const [url, init] = calls("POST")[0];
  expect(url).toMatch(/\/users\/me\/picture$/);
  expect(init.body).toBeInstanceOf(FormData);
  expect(init.headers).not.toHaveProperty("Content-Type");

  mockSize = 6 * 1024 * 1024;
  await press("Change photo");
  expect(await screen.findByText(/too big/)).toBeTruthy();
  expect(calls("POST")).toHaveLength(1);
});
