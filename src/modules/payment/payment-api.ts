import { randomUUID } from "expo-crypto";
import RazorpayCheckout from "react-native-razorpay";

import { api } from "@/lib/http/api";
import { ApiError } from "@/lib/http/send";
import { toEpochMs } from "@/lib/server-time";
import type { BookingType } from "@/modules/booking/reserve";
import { colors } from "@/theme/colors";

/** A reserved booking, which the server keeps until it is paid or expires. */
export type BookingRef = { bookingId: string; type: BookingType };

export type PaymentMethod = "UPI" | "CARD" | "NETBANKING" | "WALLET";
export const methodNames: Record<PaymentMethod, string> = {
  UPI: "UPI",
  CARD: "Credit or debit card",
  NETBANKING: "Net banking",
  WALLET: "Wallet",
};

export type Reservation = {
  reference: string;
  name: string;
  /** What has to be paid now. Less than `total` when part of a package is paid later. */
  dueNow: number;
  total: number;
  /** YYYY-MM-DD, when something is left to pay later. */
  balanceDueDate: string | null;
  expiresAt: number | null;
  methods: PaymentMethod[];
  /** Waiting for payment, paid, or neither because it expired or was cancelled. */
  state: "open" | "paid" | "closed";
  guest: { name: string; email: string; phone: string };
};

type Maybe<T> = T | null | undefined;
type ReservationResponse = {
  bookingRef?: Maybe<string>;
  totalAmount?: Maybe<number>;
  payableNowAmount?: Maybe<number>;
  balanceDueDate?: Maybe<string>;
  expiresAt?: Maybe<string>;
  status?: Maybe<string>;
  paymentAllowed?: Maybe<boolean>;
  paymentMode?: Maybe<string[]>;
  hotelSummary?: Maybe<{ hotelName?: Maybe<string> }>;
  packageSummary?: Maybe<{ packageName?: Maybe<string> }>;
  primaryGuest?: Maybe<{ name?: Maybe<string>; email?: Maybe<string>; phone?: Maybe<string> }>;
};

export async function getReservation({ bookingId, type }: BookingRef, signal?: AbortSignal): Promise<Reservation> {
  const path = type === "HOTEL" ? "/customer/bookings" : "/customer/packages/bookings";
  const row = await api<ReservationResponse>(`${path}/${encodeURIComponent(bookingId)}`, { requireAuth: true, signal });
  const total = row.totalAmount;
  if (!total) throw new Error("This booking could not be found.");
  const { name, email, phone } = row.primaryGuest ?? {};
  return {
    reference: row.bookingRef ?? "",
    name: (row.hotelSummary?.hotelName ?? row.packageSummary?.packageName ?? "").trim(),
    dueNow: row.payableNowAmount || total,
    total,
    balanceDueDate: row.balanceDueDate?.slice(0, 10) ?? null,
    expiresAt: toEpochMs(row.expiresAt),
    methods: (row.paymentMode ?? []).filter((mode): mode is PaymentMethod => mode in methodNames),
    state: row.status === "CONFIRMED" ? "paid" : row.status === "RESERVED" && row.paymentAllowed ? "open" : "closed",
    guest: {
      // The server sends "Mr Asha Rao (Primary)".
      name: (name ?? "").replace(/^(Mr|Ms|Mrs)\s+/, "").replace(/\s*\(Primary\)$/, ""),
      email: email ?? "",
      phone: (phone ?? "").replace(/-/g, ""),
    },
  };
}

type Order = {
  gatewayOrderId: string;
  gatewayPayload: { amountInPaise: number; currency: string; keyId: string };
};

function initiate({ bookingId, type }: BookingRef, method: PaymentMethod): Promise<Order> {
  const idempotencyKey = randomUUID();
  return api<Order>("/customer/payments/initiate", {
    method: "POST",
    requireAuth: true,
    headers: { "X-Idempotency-Key": idempotencyKey },
    body: { bookingId: Number(bookingId), bookingType: type, paymentMethod: method, idempotencyKey },
  });
}

async function createOrder(booking: BookingRef, method: PaymentMethod): Promise<Order> {
  try {
    return await initiate(booking, method);
  } catch (error) {
    // An earlier try is still open on the server, e.g. because the connection was lost.
    if (!(error instanceof ApiError && error.fields.payment)) throw error;
    await cancelPayment(booking);
    return initiate(booking, method);
  }
}

const cancelPayment = ({ bookingId, type }: BookingRef) =>
  api(`/customer/bookings/${type}/${encodeURIComponent(bookingId)}/payment/cancel`, {
    method: "POST",
    requireAuth: true,
    body: { reason: "USER_CANCELLED" },
  });

type Status = "PENDING" | "SUCCESS" | "FAILED";

async function getStatus({ bookingId, type }: BookingRef, signal?: AbortSignal): Promise<Status | null> {
  const path = type === "HOTEL" ? "/customer/bookings" : "/customer/packages";
  const { paymentStatus } = await api<{ paymentStatus?: Status | null }>(
    `${path}/${encodeURIComponent(bookingId)}/status`,
    { requireAuth: true, signal },
  );
  return paymentStatus ?? null;
}

const POLL_MS = 3_000;
const MINUTE_MS = 60_000;

/** Asks the server until it knows. Only the server's word counts, not Razorpay's. */
export async function waitForPayment(
  booking: BookingRef,
  method: PaymentMethod,
  signal: AbortSignal,
): Promise<PaymentResult> {
  const until = Date.now() + (method === "NETBANKING" ? 10 : 5) * MINUTE_MS;
  while (!signal.aborted && Date.now() < until) {
    // No connection is no answer: ask again.
    const status = await getStatus(booking, signal).catch(() => null);
    if (status === "SUCCESS") return "paid";
    if (status === "FAILED") return "failed";
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  return "unconfirmed";
}

export type PaymentResult = "paid" | "failed" | "unconfirmed";

/** Takes one payment from start to finish. `onConfirming` runs once the user is done in Razorpay. */
export async function pay(
  booking: BookingRef,
  { guest, name, expiresAt }: Reservation,
  method: PaymentMethod,
  { onConfirming, signal }: { onConfirming: () => void; signal: AbortSignal },
): Promise<PaymentResult> {
  // An earlier try may have gone through after all. Never charge twice.
  if ((await getStatus(booking, signal)) === "SUCCESS") return "paid";
  const { gatewayOrderId, gatewayPayload } = await createOrder(booking, method);

  try {
    await RazorpayCheckout.open({
      key: gatewayPayload.keyId,
      order_id: gatewayOrderId,
      amount: gatewayPayload.amountInPaise,
      currency: gatewayPayload.currency,
      name: "ChaloChutti",
      description: name,
      prefill: { name: guest.name, email: guest.email, contact: guest.phone, method: method.toLowerCase() },
      theme: { color: colors.navy },
      // Closes when the reservation does.
      ...(expiresAt && { timeout: Math.max(1, Math.floor((expiresAt - Date.now()) / 1000)) }),
    });
  } catch {
    // Closed or failed. The money can still have moved, so the server decides.
    const status = await getStatus(booking, signal).catch(() => null);
    if (status === "SUCCESS") return "paid";
    // If this doesn't arrive, the next try cancels first.
    await cancelPayment(booking).catch(() => {});
    return "failed";
  }
  onConfirming();
  return waitForPayment(booking, method, signal);
}
