import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { Photo } from "@/components/Photo";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const send = (attempt: number, event: string, nativeEvent = {}) =>
  fireEvent(screen.getByTestId(`photo-try-${attempt}`), event, { nativeEvent });

test("a stalled photo is downloaded again, but a slow one is left alone", async () => {
  await render(<Photo uri="https://x.test/a.jpg" />);
  await wait(11_000);
  await send(1, "progress", { loaded: 10, total: 100 });
  await wait(11_000);
  expect(screen.getByTestId("photo-try-1")).toBeTruthy();
  await wait(1_500);
  expect(screen.queryByTestId("photo-try-1")).toBeNull();
  await send(2, "load");
  expect(screen.queryByTestId("photo-loading")).toBeNull();
  await wait(60_000);
  expect(screen.getByTestId("photo-try-2")).toBeTruthy();
});

test("it stops trying after four failures", async () => {
  await render(<Photo uri="https://x.test/a.jpg" />);
  for (const attempt of [1, 2, 3, 4]) await send(attempt, "error", { error: "no" });
  expect(screen.queryByTestId(/photo-/)).toBeNull();
});
