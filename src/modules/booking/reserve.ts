import { randomUUID } from "expo-crypto";

import { api } from "@/lib/http/api";
import { ApiError } from "@/lib/http/send";
import { toEpochMs } from "@/lib/server-time";
import { cityIds, splitRooms } from "@/modules/packages/package-results";
import { toIsoDay } from "@/modules/search/dates";

import type { GuestForm } from "./guests";
import { instancePart, type PackageChoice, type PackageQuote } from "./package-quote";
import type { BookingChoice, Quote } from "./quote";
import { getReserveAttempt, setReserveAttempt } from "./reserve-attempt";
import type { AnyQuote } from "./use-quote";

export type BookingType = "HOTEL" | "PACKAGE";

type ReserveResponse = { bookingId?: number; status?: string; expiresAt?: string | null };

/**
 * Holds the booking for a few minutes so it can be paid. The same booking is held
 * only once: going back and forth, or trying again after a lost connection, gives
 * the reservation that is already there.
 */
export async function reserve(
  choice: BookingChoice | PackageChoice,
  quote: AnyQuote,
  form: GuestForm,
  payPart: boolean,
): Promise<{ bookingId: string; type: BookingType }> {
  const { type, path, body } =
    "packageId" in choice
      ? packageRequest(choice, quote as PackageQuote, payPart)
      : hotelRequest(choice, quote as Quote);
  const fullBody = { ...body, ...people(form) };
  const request = JSON.stringify([path, fullBody]);

  let attempt = getReserveAttempt();
  const held = attempt?.reservation;
  const expired = !!held?.expiresAt && held.expiresAt <= Date.now();
  if (!attempt || attempt.request !== request || expired) {
    attempt = { request, idempotencyKey: randomUUID(), reservation: null };
    setReserveAttempt(attempt);
  } else if (held) {
    return { bookingId: held.id, type };
  }

  try {
    const response = await api<ReserveResponse>(path, {
      method: "POST",
      requireAuth: true,
      headers: { "X-Idempotency-Key": attempt.idempotencyKey },
      body: fullBody,
    });
    if (!response.bookingId || response.status !== "RESERVED") {
      setReserveAttempt(null);
      throw new Error("This booking could not be reserved. Please try again.");
    }
    const id = String(response.bookingId);
    setReserveAttempt({ ...attempt, reservation: { id, expiresAt: toEpochMs(response.expiresAt) } });
    return { bookingId: id, type };
  } catch (error) {
    // A refusal is final. Without an answer the server may have reserved, so keep the key.
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) setReserveAttempt(null);
    throw error;
  }
}

function hotelRequest({ hotelId, roomId, ratePlanId, checkIn, checkOut, travellers }: BookingChoice, quote: Quote) {
  return {
    type: "HOTEL" as const,
    path: "/customer/bookings/reserve-login",
    body: {
      hotelId,
      checkIn: toIsoDay(checkIn),
      checkOut: toIsoDay(checkOut),
      roomSelections: [
        {
          roomId,
          ratePlanId: Number(ratePlanId),
          quantity: quote.rooms,
          adults: travellers.adults,
          children: travellers.childAges.length,
          childAges: travellers.childAges,
        },
      ],
    },
  };
}

function packageRequest(choice: PackageChoice, quote: PackageQuote, payPart: boolean) {
  return {
    type: "PACKAGE" as const,
    path: `/customer/packages/${encodeURIComponent(choice.packageId)}/reserve-login`,
    body: {
      travelDate: toIsoDay(choice.date),
      departureCityId: cityIds(choice).departureCityId,
      rooms: splitRooms(choice.travellers),
      selectedComponents: quote.trip.parts,
      ...instancePart(choice),
      payToBook: payPart && !!quote.payLater,
    },
  };
}

const people = ({ guests, gst }: GuestForm) => ({
  guestDetails: guests.map(({ title, firstName, lastName, email, mobile }) => ({
    title,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    mobileCountryCode: "+91",
    mobileNumber: mobile,
  })),
  ...(gst && {
    gstDetails: {
      registrationNumber: gst.number.trim().toUpperCase(),
      registeredCompanyName: gst.company.trim(),
      registeredCompanyAddress: gst.address.trim(),
    },
  }),
});
