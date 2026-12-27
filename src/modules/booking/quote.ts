import { env } from "@/config/env";
import { formatPrice } from "@/lib/format-price";
import { api } from "@/lib/http/api";
import { clockTime } from "@/modules/hotels/hotel-details";
import { sampleDetails } from "@/modules/hotels/sample-details";
import { formatWeekday, toIsoDay } from "@/modules/search/dates";
import { nightsBetween, readHotelSearch, type HotelSearch, type HotelSearchParams } from "@/modules/search/hotel-search";
import { travellerParams } from "@/modules/search/travellers";

/** The room and stay being booked. Travels in the route from hotel details to payment. */
export type BookingChoice = Pick<HotelSearch, "checkIn" | "checkOut" | "travellers"> & {
  hotelId: string;
  roomId: string;
  ratePlanId: string;
};

export type BookingParams = HotelSearchParams & { roomId?: string; ratePlanId?: string };

export function bookingParams({ hotelId, roomId, ratePlanId, checkIn, checkOut, travellers }: BookingChoice) {
  return {
    hotelId,
    roomId,
    ratePlanId,
    checkIn: toIsoDay(checkIn),
    checkOut: toIsoDay(checkOut),
    ...travellerParams(travellers),
  };
}

/** Null when the route doesn't say what is being booked. */
export function readBookingChoice(params: BookingParams): BookingChoice | null {
  const { hotelId, roomId, ratePlanId } = params;
  const search = readHotelSearch({ ...params, value: "Hotel" });
  if (!hotelId || !roomId || !ratePlanId || !search) return null;
  const { checkIn, checkOut, travellers } = search;
  return { hotelId, roomId, ratePlanId, checkIn, checkOut, travellers };
}

export type PriceLine = { label: string; amount: number };

/** The server's own price and terms for a choice. Asking for one books nothing. */
export type Quote = {
  hotelName: string;
  city: string;
  imageUrl: string;
  checkInTime: string;
  checkOutTime: string;
  nights: number;
  /** Can be more than asked for when the group needs them. */
  rooms: number;
  roomName: string;
  inclusions: string[];
  /** When there are no steps to list, `note` says it all. */
  cancellation: { steps: { when: string; charge: string }[]; note: string };
  /** For the payment page: the name first. */
  summary: string[];
  /** Adds up to `total`. */
  lines: PriceLine[];
  total: number;
};

type Maybe<T> = T | null | undefined;
type Slab = { fromHours: number; toHours: number; penaltyType?: Maybe<string>; penaltyValue?: Maybe<number> };

type PreviewResponse = {
  hotelPreview?: Maybe<{
    hotel?: Maybe<{ name?: Maybe<string>; city?: Maybe<string>; image?: Maybe<string> }>;
    stayDetails?: Maybe<{
      checkIn?: Maybe<{ time?: Maybe<string> }>;
      checkOut?: Maybe<{ time?: Maybe<string> }>;
      nights?: Maybe<number>;
      occupancy?: Maybe<{ effectiveRooms?: Maybe<number> }>;
    }>;
    roomSummaries?: Maybe<
      {
        roomName?: Maybe<string>;
        effectiveRooms?: Maybe<number>;
        ratePlan?: Maybe<{
          inclusions?: Maybe<string[]>;
          refundable?: Maybe<boolean>;
          cancellationText?: Maybe<string>;
          cancellationSlabs?: Maybe<Slab[]>;
          noShowPenaltyType?: Maybe<string>;
          noShowPenaltyValue?: Maybe<number>;
        }>;
      }[]
    >;
    priceBreakup?: Maybe<{
      basePrice?: Maybe<number>;
      promoDiscount?: Maybe<number>;
      discount?: Maybe<number>;
      hotelGst?: Maybe<number>;
      serviceFee?: Maybe<number>;
      totalAmount?: Maybe<number>;
      finalPrice?: Maybe<number>;
      /** Travel partners only. */
      agentNetCommission?: Maybe<number>;
    }>;
  }>;
};

export async function getQuote(choice: BookingChoice, signal?: AbortSignal): Promise<Quote> {
  if (env.usesSampleData) return sampleQuote(choice);
  const { hotelId, roomId, ratePlanId, checkIn, checkOut, travellers } = choice;
  const { hotelPreview } = await api<PreviewResponse>("/customer/hotels/preview", {
    method: "POST",
    signal,
    body: {
      hotelId,
      checkIn: toIsoDay(checkIn),
      checkOut: toIsoDay(checkOut),
      roomSelections: [
        {
          roomId,
          ratePlanId: Number(ratePlanId),
          quantity: travellers.rooms,
          adults: travellers.adults,
          children: travellers.childAges.length,
          childAges: travellers.childAges,
        },
      ],
      guestDetails: [],
    },
  });

  const { hotel, stayDetails, roomSummaries, priceBreakup: price } = hotelPreview ?? {};
  const room = roomSummaries?.[0];
  const total = price?.totalAmount ?? price?.finalPrice;
  // Without a price there is nothing to agree to.
  if (!room || !total) throw new Error("This room is no longer available for your stay.");

  return {
    hotelName: hotel?.name?.trim() ?? "",
    city: hotel?.city ?? "",
    imageUrl: hotel?.image ?? "",
    checkInTime: arrivalTime(stayDetails?.checkIn?.time),
    checkOutTime: arrivalTime(stayDetails?.checkOut?.time),
    nights: stayDetails?.nights ?? nightsBetween(checkIn, checkOut),
    rooms: stayDetails?.occupancy?.effectiveRooms ?? room.effectiveRooms ?? travellers.rooms,
    roomName: room.roomName?.trim() || "Room",
    inclusions: room.ratePlan?.inclusions ?? [],
    cancellation: toCancellation(room.ratePlan ?? {}),
    summary: staySummary(hotel?.name, room.roomName, choice),
    lines: stayLines(price ?? {}, total),
    total,
  };
}

const staySummary = (hotel: Maybe<string>, room: Maybe<string>, { checkIn, checkOut }: Pick<BookingChoice, "checkIn" | "checkOut">) =>
  [hotel?.trim() ?? "", room?.trim() ?? "", `${formatWeekday(checkIn)} – ${formatWeekday(checkOut)}`].filter(Boolean);

/** After 14:00 → After 2:00 PM */
const arrivalTime = (text: Maybe<string>) => (text ?? "").replace(/\d{1,2}:\d{2}/, clockTime);

type Price = NonNullable<NonNullable<PreviewResponse["hotelPreview"]>["priceBreakup"]>;

function stayLines(price: Price, total: number): PriceLine[] {
  return priceLines(
    [
      { label: "Room price", amount: price.basePrice ?? 0 },
      { label: "Property discount", amount: -Math.abs(price.promoDiscount ?? price.discount ?? 0) },
      { label: "Taxes & fees", amount: (price.hotelGst ?? 0) + (price.serviceFee ?? 0) },
      { label: "Your commission after TDS", amount: -(price.agentNetCommission ?? 0) },
    ],
    total,
  );
}

/** Leaves out empty lines, and all of them when they don't explain the total. */
export function priceLines(all: PriceLine[], total: number): PriceLine[] {
  const lines = all.filter(({ amount }) => amount);
  // Never show a breakdown that contradicts the total. Prices are shown in whole rupees.
  const sum = lines.reduce((sofar, { amount }) => sofar + amount, 0);
  return Math.abs(sum - total) <= 1 ? lines : [];
}

type Terms = {
  refundable?: Maybe<boolean>;
  cancellationText?: Maybe<string>;
  cancellationSlabs?: Maybe<Slab[]>;
  noShowPenaltyType?: Maybe<string>;
  noShowPenaltyValue?: Maybe<number>;
};

const ALWAYS_HOURS = 9999;
const isPercentage = (type: Maybe<string>, value: Maybe<number>): value is number =>
  type === "PERCENTAGE" && typeof value === "number";

const chargeText = (percent: number) =>
  percent === 0 ? "Free cancellation" : percent === 100 ? "No refund" : `${percent}% charge`;

/** 72 → 72 hours, 168 → 7 days */
const leadTime = (hours: number) => (hours > 72 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} hours`);

function toCancellation(terms: Terms): Quote["cancellation"] {
  const text = terms.cancellationText?.trim() ?? "";
  const slabs = [...(terms.cancellationSlabs ?? [])].sort((a, b) => b.fromHours - a.fromHours);
  // One step that always applies says less than the hotel's own words, and other
  // charge types can't be put into words safely.
  const listed = slabs.length > 1 && slabs.every((slab) => isPercentage(slab.penaltyType, slab.penaltyValue));
  const steps = listed
    ? slabs.map(({ fromHours, toHours, penaltyValue }) => ({
        when:
          toHours >= ALWAYS_HOURS
            ? `More than ${leadTime(fromHours)} before check-in`
            : fromHours <= 0
              ? `Less than ${leadTime(toHours)} before check-in`
              : `${leadTime(fromHours)} to ${leadTime(toHours)} before check-in`,
        charge: chargeText(penaltyValue ?? 0),
      }))
    : [];
  const noShow =
    isPercentage(terms.noShowPenaltyType, terms.noShowPenaltyValue) && !/no-?show/i.test(text)
      ? `If you don't arrive: ${chargeText(terms.noShowPenaltyValue).toLowerCase()}.`
      : "";
  const fallback = terms.refundable === false ? "Non-refundable." : "Ask the hotel about its cancellation terms.";
  return { steps, note: [listed ? "" : text || fallback, noShow].filter(Boolean).join(" ") };
}

/** For UAT, until it has a real API URL. */
function sampleQuote({ hotelId, roomId, ratePlanId, checkIn, checkOut }: BookingChoice): Quote {
  const hotel = sampleDetails(hotelId);
  const room = hotel.rooms.find(({ id }) => id === roomId);
  const plan = room?.plans.find(({ id }) => id === ratePlanId);
  if (!room || !plan) throw new Error("This room is no longer available for your stay.");
  const nights = nightsBetween(checkIn, checkOut);
  const base = (plan.originalPrice ?? plan.price) * nights;
  const total = (plan.price + plan.taxes) * nights;
  return {
    hotelName: hotel.name,
    city: hotel.city,
    imageUrl: hotel.images[0] ?? "",
    checkInTime: `After ${hotel.checkInTime}`,
    checkOutTime: `Before ${hotel.checkOutTime}`,
    nights,
    rooms: plan.rooms,
    roomName: room.name,
    inclusions: plan.inclusions,
    cancellation: { steps: [], note: "Cancellation depends on the booking terms." },
    summary: staySummary(hotel.name, room.name, { checkIn, checkOut }),
    lines: stayLines({ basePrice: base, discount: base - plan.price * nights, hotelGst: plan.taxes * nights }, total),
    total,
  };
}

/** −₹600 */
export const formatAmount = (amount: number) => (amount < 0 ? `−${formatPrice(-amount)}` : formatPrice(amount));
