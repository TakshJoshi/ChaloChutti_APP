import { formatPrice } from "@/lib/format-price";
import { api } from "@/lib/http/api";
import type { DownloadedFile } from "@/lib/http/send";
import { toEpochMs } from "@/lib/server-time";
import { priceLines, type PriceLine } from "@/modules/booking/quote";
import type { BookingType } from "@/modules/booking/reserve";
import { formatWeekday, parseIsoDay } from "@/modules/search/dates";
import { count } from "@/modules/search/travellers";

type Maybe<T> = T | null | undefined;
type Tone = "good" | "waiting" | "bad" | "done";
export type BookingStatus = { label: string; tone: Tone };

const statuses: Record<string, BookingStatus> = {
  CONFIRMED: { label: "Confirmed", tone: "good" },
  UPCOMING: { label: "Upcoming", tone: "good" },
  COMPLETED: { label: "Completed", tone: "done" },
  PENDING: { label: "Payment pending", tone: "waiting" },
  RESERVED: { label: "Payment pending", tone: "waiting" },
  PAYMENT_FAILED: { label: "Payment failed", tone: "bad" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
  EXPIRED: { label: "Expired", tone: "done" },
};

function toStatus(code: Maybe<string>): BookingStatus {
  if (code && statuses[code]) return statuses[code];
  const text = (code ?? "").replace(/_/g, " ").toLowerCase();
  return { label: text.charAt(0).toUpperCase() + text.slice(1), tone: "waiting" };
}

export type BookingItem = {
  id: string;
  type: BookingType;
  reference: string;
  title: string;
  place: string;
  dates: string;
  imageUrl: string;
  amount: number | null;
  status: BookingStatus;
  /** Which tax invoice the server has for it, or null. */
  invoiceKind: string | null;
};

export type BookingsPage = { bookings: BookingItem[]; nextPage: number | null };

// Hotel and package bookings name the same things differently.
type BookingRow = Partial<
  Record<
    | "bookingRef" | "referenceNumber" | "bookingType" | "productType" | "type" | "status" | "bookingStatus"
    | "paymentStatus" | "hotelImage" | "imageUrl" | "image" | "thumbnail" | "hotelName" | "packageName" | "title"
    | "destination" | "city" | "location" | "checkIn" | "checkOut" | "travelStartDate" | "travelEndDate" | "bookingDate" | "taxInvoiceKind",
    string | null
  > &
    Record<"id" | "totalAmount" | "payableAmount" | "amount", number | null> & {
      /** The reference (text) in the list, next to a numeric `id`. */
      bookingId: string | number | null;
      taxInvoiceAvailable: boolean | null;
    }
>;

// The API guide says `content`, but the server sends the rows as `data`.
type BookingsAnswer = {
  data?: Maybe<BookingRow[]>;
  content?: Maybe<BookingRow[]>;
  last?: Maybe<boolean>;
  totalPages?: Maybe<number>;
};

const PAGE_SIZE = 10;

export async function getBookings(search: string, page: number, signal?: AbortSignal): Promise<BookingsPage> {
  const query = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
  if (search) query.append("search", search);
  const answer = await api<Maybe<BookingsAnswer>>(`/user/booking/me?${query}`, { requireAuth: true, signal });
  const last = answer?.last ?? page + 1 >= (answer?.totalPages ?? 0);
  return {
    bookings: (answer?.data ?? answer?.content ?? []).flatMap((row) => toItem(row) ?? []),
    nextPage: last ? null : page + 1,
  };
}

function toItem(row: BookingRow): BookingItem | null {
  const id = row.id ?? row.bookingId;
  if (id == null) return null;
  const type = /PACKAGE/i.test(row.bookingType ?? row.type ?? row.productType ?? "") ? "PACKAGE" : "HOTEL";
  const place = (row.destination ?? row.city ?? row.location ?? "").trim();
  const booked = day(row.bookingDate);
  const name = (row.hotelName ?? row.packageName ?? row.title ?? "").trim();
  return {
    id: String(id),
    type,
    reference: row.bookingRef ?? row.referenceNumber ?? (typeof row.bookingId === "string" ? row.bookingId : ""),
    title: name || place || (type === "HOTEL" ? "Hotel booking" : "Holiday package"),
    place: name ? place : "",
    dates:
      dateRange(row.checkIn ?? row.travelStartDate, row.checkOut ?? row.travelEndDate) ||
      (booked ? `Booked ${booked}` : ""),
    imageUrl: row.hotelImage ?? row.imageUrl ?? row.image ?? row.thumbnail ?? "",
    amount: row.totalAmount ?? row.payableAmount ?? row.amount ?? null,
    status: toStatus(row.status ?? row.bookingStatus ?? row.paymentStatus),
    invoiceKind: row.taxInvoiceAvailable ? (row.taxInvoiceKind ?? "") : null,
  };
}

/** Travel dates are plain days, whatever the time zone. */
const day = (value: Maybe<string>) => {
  const date = parseIsoDay(value?.slice(0, 10));
  return date ? formatWeekday(date) : "";
};
const dateRange = (from: Maybe<string>, to: Maybe<string>) => [day(from), day(to)].filter(Boolean).join(" – ");

export type BookingDetails = {
  id: string;
  type: BookingType;
  reference: string;
  bookedOn: string;
  title: string;
  place: string;
  imageUrl: string;
  status: BookingStatus;
  start: string;
  end: string;
  facts: string;
  guest: { name: string; contact: string };
  lines: PriceLine[];
  total: number;
  payment: {
    paid: number | null;
    pending: number;
    dueDate: string;
    /** Reserved but not paid yet, and still in time. */
    canPay: boolean;
  };
  canCancel: boolean;
  /** What cancelling costs, as far as the booking itself says. */
  cancellation: CancellationTerms;
  /** Null unless the booking was cancelled. */
  refund: string | null;
  documents: BookingDocument[];
};

export type CancellationTerms = { charge: number | null; refund: number | null; text: string };
export type BookingDocument = { label: string; path: string; fileName: string };

type CancellationRow = {
  cancellable?: Maybe<boolean>;
  cancellationCharge?: Maybe<number>;
  refundAmount?: Maybe<number>;
  cancellationPolicyText?: Maybe<string>;
  cancellationPolicyInfo?: Maybe<{ summaryText?: Maybe<string> }>;
};

type DetailsRow = {
  bookingRef?: Maybe<string>;
  bookingDateTime?: Maybe<string>;
  status?: Maybe<string>;
  packageStatus?: Maybe<string>;
  bookingStatus?: Maybe<string>;
  totalAmount?: Maybe<number>;
  hotelSummary?: Maybe<{ hotelName?: Maybe<string>; location?: Maybe<string>; imageUrl?: Maybe<string> }>;
  bookingRooms?: Maybe<{ roomName?: Maybe<string> }[]>;
  packageDetails?: Maybe<PackageRow>;
  packageSummary?: Maybe<PackageRow>;
  staySummary?: Maybe<{
    checkIn?: Maybe<string>;
    checkOut?: Maybe<string>;
    nightsDisplay?: Maybe<string>;
    occupancyDisplay?: Maybe<string>;
  }>;
  primaryGuest?: Maybe<{ name?: Maybe<string>; email?: Maybe<string>; phone?: Maybe<string> }>;
  costBreakup?: Maybe<Partial<Record<"hotelFare" | "taxes" | "serviceFees" | "discount" | "totalDue", number | null>>>;
  payment?: Maybe<{
    paidAmount?: Maybe<number>;
    pendingAmount?: Maybe<number>;
    payableNowType?: Maybe<string>;
    balanceDueDate?: Maybe<string>;
    paymentAllowed?: Maybe<boolean>;
  }>;
  cancellation?: Maybe<CancellationRow>;
  refund?: Maybe<{ amount?: Maybe<number>; status?: Maybe<string> }>;
};

type PackageRow = {
  packageName?: Maybe<string>;
  imageUrl?: Maybe<string>;
  coverImageUrl?: Maybe<string>;
  travelStartDate?: Maybe<string>;
  travelEndDate?: Maybe<string>;
  totalNights?: Maybe<number>;
};

export type BookingKey = { id: string; type: BookingType; invoiceKind: string | null };

export async function getBooking({ id, type, invoiceKind }: BookingKey, signal?: AbortSignal): Promise<BookingDetails> {
  const row = await api<Maybe<DetailsRow>>(`/user/booking/${encodeURIComponent(id)}?bookingType=${type}`, {
    requireAuth: true,
    signal,
  });
  if (!row?.bookingRef) throw new Error("This booking is not available.");
  const { hotelSummary: hotel, staySummary: stay, costBreakup: cost, payment, cancellation, refund, primaryGuest } = row;
  const trip = row.packageDetails ?? row.packageSummary;
  const total = row.totalAmount ?? cost?.totalDue ?? 0;
  const status = row.status ?? row.packageStatus ?? row.bookingStatus ?? "";
  const cancelled = status === "CANCELLED";
  const bookedOn = toEpochMs(row.bookingDateTime);

  return {
    id,
    type,
    reference: row.bookingRef,
    bookedOn: bookedOn ? formatWeekday(new Date(bookedOn)) : "",
    title: (hotel?.hotelName ?? trip?.packageName ?? "").trim() || (type === "HOTEL" ? "Hotel booking" : "Holiday package"),
    place: hotel?.location?.trim() ?? "",
    imageUrl: hotel?.imageUrl ?? trip?.imageUrl ?? trip?.coverImageUrl ?? "",
    status: toStatus(status),
    start: day(stay?.checkIn ?? trip?.travelStartDate),
    end: day(stay?.checkOut ?? trip?.travelEndDate),
    facts: [
      stay?.nightsDisplay ?? (trip?.totalNights ? count(trip.totalNights, "night") : ""),
      stay?.occupancyDisplay?.replace(/\s*\|\s*/g, " · "),
      ...new Set((row.bookingRooms ?? []).map(({ roomName }) => roomName?.trim())),
    ]
      .filter(Boolean)
      .join(" · "),
    guest: {
      name: (primaryGuest?.name ?? "").replace(/\s*\(Primary\)$/, ""),
      contact: [primaryGuest?.email, primaryGuest?.phone?.replace("-", " ")].filter(Boolean).join(" · "),
    },
    lines: priceLines(
      [
        { label: type === "HOTEL" ? "Room price" : "Package price", amount: cost?.hotelFare ?? 0 },
        { label: "Discount", amount: -Math.abs(cost?.discount ?? 0) },
        { label: "Taxes & fees", amount: (cost?.taxes ?? 0) + (cost?.serviceFees ?? 0) },
      ],
      total,
    ),
    total,
    payment: {
      paid: payment?.paidAmount ?? null,
      pending: cancelled ? 0 : (payment?.pendingAmount ?? 0),
      dueDate: day(payment?.balanceDueDate),
      canPay:
        ["PENDING", "RESERVED"].includes(status) &&
        !!payment?.paymentAllowed &&
        payment.payableNowType !== "BALANCE_PAYMENT",
    },
    canCancel: !!cancellation?.cancellable && !cancelled,
    cancellation: toTerms(cancellation),
    refund: cancelled ? refundText(refund) : null,
    documents: documents({ id, type, invoiceKind }, row.bookingRef, status),
  };
}

function refundText(refund: DetailsRow["refund"]): string {
  const amount = refund?.amount ? formatPrice(refund.amount) : "";
  switch (refund?.status) {
    case "COMPLETED":
      return `${amount} refunded`.trim();
    case "PENDING":
      return `${amount} on its way`.trim();
    case "FAILED":
      return "Refund failed. Please contact support.";
    default:
      return "No refund";
  }
}

function documents({ id, type, invoiceKind }: BookingKey, reference: string, status: string): BookingDocument[] {
  const base = `/${type === "HOTEL" ? "bookings" : "booking/package"}/${encodeURIComponent(id)}`;
  const all: BookingDocument[] = [];
  if (["CONFIRMED", "UPCOMING", "COMPLETED"].includes(status)) {
    all.push({
      label: "Voucher",
      path: `${base}/${type === "HOTEL" ? "confirmation" : "voucher"}`,
      fileName: `${reference}-voucher.pdf`,
    });
  }
  if (status === "CANCELLED") {
    all.push({
      label: "Cancellation voucher",
      path: `${base}/${type === "HOTEL" ? "cancellation" : "cancellation-voucher"}`,
      fileName: `${reference}-cancellation.pdf`,
    });
  }
  if (type === "PACKAGE" && invoiceKind !== null) {
    const kind = invoiceKind ? `?kind=${encodeURIComponent(invoiceKind)}` : "";
    all.push({
      label: "Tax invoice",
      path: `/packages/bookings/${encodeURIComponent(id)}/tax-invoice/pdf${kind}`,
      fileName: `${reference}-invoice.pdf`,
    });
  }
  return all;
}

export const downloadDocument = ({ path }: BookingDocument) =>
  api<DownloadedFile>(path, { requireAuth: true, file: true, timeoutMs: 60_000 });

function toTerms(row: Maybe<CancellationRow>): CancellationTerms {
  return {
    charge: row?.cancellationCharge ?? null,
    refund: row?.refundAmount ?? null,
    text: (row?.cancellationPolicyText ?? row?.cancellationPolicyInfo?.summaryText ?? "").trim(),
  };
}

/** What cancelling costs right now. Asking cancels nothing. */
export async function getCancellationTerms(booking: BookingDetails, signal?: AbortSignal): Promise<CancellationTerms> {
  // A hotel's terms come with the booking.
  if (booking.type === "HOTEL") return booking.cancellation;
  const row = await api<Maybe<CancellationRow>>(
    `/customer/packages/bookings/${encodeURIComponent(booking.id)}/cancellation-preview`,
    { requireAuth: true, signal },
  );
  const terms = toTerms(row);
  return { ...terms, text: terms.text || booking.cancellation.text };
}

export const cancelBooking = ({ id, type }: BookingDetails, reason: string) =>
  api(`${type === "HOTEL" ? "/bookings" : "/customer/packages/bookings"}/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    requireAuth: true,
    body: { reason },
  });
