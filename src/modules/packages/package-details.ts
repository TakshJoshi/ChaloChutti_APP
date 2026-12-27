import { env } from "@/config/env";
import { api } from "@/lib/http/api";
import type { Policy } from "@/modules/hotels/hotel-details";
import { toIsoDay } from "@/modules/search/dates";
import type { PackageSearch } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";

import { cityIds, splitRooms, tidy } from "./package-results";
import { samplePackageDetails } from "./sample-packages";

export type TripItem = {
  key: string;
  kind: "transfer" | "hotel" | "activity";
  title: string;
  facts: string;
  text: string;
  imageUrl: string;
};

export type TripDay = { number: number; city: string; text: string; items: TripItem[] };

/** What the price check and the booking need to know about the parts of a package. */
export type PackageParts = {
  hotels: { dayNumber: number; hotelId: number; hotelUuid: string; roomId: number; ratePlanId: number }[];
  transfers: { transferId: number; transferOptionId: number }[];
  activities: { activityId: number }[];
};

export type PackageDetails = {
  id: string;
  name: string;
  images: string[];
  nights: number;
  days: number;
  places: string[];
  counts: { label: string; value: number }[];
  itinerary: TripDay[];
  policies: Policy[];
  /** For the whole group. */
  total: number;
  /** Days without a free hotel. The package can't be booked then: its price leaves them out. */
  daysWithoutHotel: number[];
  parts: PackageParts;
};

type Maybe<T> = T | null | undefined;

type HotelRow = {
  hotelId: number;
  hotelUuid?: Maybe<string>;
  hotelName?: Maybe<string>;
  starRating?: Maybe<number>;
  address?: Maybe<string>;
  nights?: Maybe<number>;
  room?: Maybe<{
    roomId?: Maybe<number>;
    ratePlanId?: Maybe<number>;
    mealPlanType?: Maybe<string>;
    roomType?: Maybe<string>;
  }>;
  images?: Maybe<string[]>;
};

type TransferRow = {
  transferId: number;
  transferOptionId?: Maybe<number>;
  from?: Maybe<string>;
  to?: Maybe<string>;
  category?: Maybe<string>;
  vehicle?: Maybe<{ name?: Maybe<string>; seats?: Maybe<number>; ac?: Maybe<boolean>; luggage?: Maybe<number> }>;
  imageUrl?: Maybe<string>;
};

type ActivityRow = {
  activityId: number;
  title?: Maybe<string>;
  durationHours?: Maybe<number>;
  description?: Maybe<string>;
  imageUrl?: Maybe<string>;
};

type DayRow = {
  dayNumber: number;
  city?: Maybe<string>;
  description?: Maybe<string>;
  hotelIds?: Maybe<number[]>;
  transferIds?: Maybe<number[]>;
  activityIds?: Maybe<number[]>;
};

export type PackageResponse = {
  packageInfo?: Maybe<{
    packageName?: Maybe<string>;
    durationDays?: Maybe<number>;
    durationNights?: Maybe<number>;
    destinations?: Maybe<{ city?: Maybe<string>; nights?: Maybe<number> }[]>;
  }>;
  images?: Maybe<{ url?: Maybe<string> }[]>;
  pricing?: Maybe<{
    originalPrice?: Maybe<number>;
    discountPercentage?: Maybe<number>;
    taxAmount?: Maybe<number>;
    finalPrice?: Maybe<number>;
  }>;
  masters?: Maybe<{
    hotels?: Maybe<HotelRow[]>;
    transfers?: Maybe<TransferRow[]>;
    activities?: Maybe<ActivityRow[]>;
  }>;
  itinerary?: Maybe<DayRow[]>;
  policies?: Maybe<{
    cancellationPolicy?: Maybe<string>;
    paymentPolicy?: Maybe<string>;
    termsAndConditions?: Maybe<string>;
    importantNotes?: Maybe<string>;
  }>;
};

export async function getPackageDetails(
  packageId: string,
  search: PackageSearch,
  signal?: AbortSignal,
): Promise<PackageDetails> {
  if (env.usesSampleData) return samplePackageDetails(packageId, search.travellers);
  const response = await api<PackageResponse>(`/customer/packages/${encodeURIComponent(packageId)}/details`, {
    method: "POST",
    signal,
    body: {
      packageId: Number(packageId),
      travelDate: toIsoDay(search.date),
      departureCityId: cityIds(search).departureCityId,
      rooms: splitRooms(search.travellers),
    },
  });
  return toDetails(packageId, response);
}

function toDetails(id: string, { packageInfo, images, pricing, masters, itinerary, policies }: PackageResponse) {
  const total = pricing?.finalPrice;
  if (!packageInfo?.packageName || !itinerary?.length || !total) throw new Error("This package is no longer available.");

  const hotels = new Map((masters?.hotels ?? []).map((row) => [row.hotelId, row]));
  const transfers = new Map((masters?.transfers ?? []).map((row) => [row.transferId, row]));
  const activities = new Map((masters?.activities ?? []).map((row) => [row.activityId, row]));

  const parts: PackageParts = { hotels: [], transfers: [], activities: [] };
  const daysWithoutHotel: number[] = [];
  let lastHotel: number | null = null;

  const days = itinerary.map((day): TripDay => {
    const items: TripItem[] = [];
    for (const transferId of day.transferIds ?? []) {
      const row = transfers.get(transferId);
      if (!row) continue;
      if (row.transferOptionId != null && !parts.transfers.some((part) => part.transferId === transferId)) {
        parts.transfers.push({ transferId, transferOptionId: row.transferOptionId });
      }
      items.push(toTransfer(row));
    }
    for (const hotelId of day.hotelIds ?? []) {
      const row = hotels.get(hotelId);
      const { roomId, ratePlanId } = row?.room ?? {};
      if (!row?.hotelUuid || roomId == null || ratePlanId == null) {
        daysWithoutHotel.push(day.dayNumber);
        continue;
      }
      // A stay of several nights is listed on each of its days, but booked once.
      const sameStay = lastHotel === hotelId;
      if (!sameStay) parts.hotels.push({ dayNumber: day.dayNumber, hotelId, hotelUuid: row.hotelUuid, roomId, ratePlanId });
      lastHotel = hotelId;
      items.push(toHotel(row, sameStay));
    }
    for (const activityId of day.activityIds ?? []) {
      if (!parts.activities.some((part) => part.activityId === activityId)) parts.activities.push({ activityId });
      const row = activities.get(activityId);
      if (row?.title) items.push(toActivity(row));
    }
    return { number: day.dayNumber, city: day.city?.trim() ?? "", text: plainText(day.description), items };
  });

  const details: PackageDetails = {
    id,
    name: tidy(packageInfo.packageName),
    images: [...new Set((images ?? []).flatMap(({ url }) => url?.trim() || []))],
    nights: packageInfo.durationNights ?? days.length - 1,
    days: packageInfo.durationDays ?? days.length,
    places: (packageInfo.destinations ?? []).flatMap(({ city, nights }) =>
      city?.trim() ? `${city.trim()}${nights ? ` (${nights}N)` : ""}` : [],
    ),
    counts: [
      { label: "Hotels", value: parts.hotels.length },
      { label: "Transfers", value: parts.transfers.length },
      { label: "Activities", value: parts.activities.length },
    ].filter(({ value }) => value),
    itinerary: days,
    policies: [
      { title: "Cancellation", text: policies?.cancellationPolicy },
      { title: "Payment", text: policies?.paymentPolicy },
      { title: "Terms and conditions", text: policies?.termsAndConditions },
      { title: "Important notes", text: policies?.importantNotes },
    ]
      .map(({ title, text }) => ({ title, lines: plainText(text).split("\n").filter(Boolean) }))
      .filter(({ lines }) => lines.length),
    total,
    daysWithoutHotel,
    parts,
  };
  return details;
}

function toTransfer({ transferId, category, from, to, vehicle, imageUrl }: TransferRow): TripItem {
  return {
    key: `transfer:${transferId}`,
    kind: "transfer",
    title: tidy(category ?? "") || [from, to].filter(Boolean).join(" to ") || "Transfer",
    facts: [
      vehicle?.name?.trim(),
      vehicle?.seats ? count(vehicle.seats, "seat") : "",
      vehicle?.ac ? "AC" : "",
      vehicle?.luggage ? count(vehicle.luggage, "bag") : "",
    ]
      .filter(Boolean)
      .join(" · "),
    text: "",
    imageUrl: imageUrl ?? "",
  };
}

function toHotel({ hotelId, hotelName, starRating, address, nights, room, images }: HotelRow, sameStay: boolean): TripItem {
  const name = tidy(hotelName ?? "") || "Hotel";
  if (sameStay) {
    return { key: `hotel:${hotelId}`, kind: "hotel", title: name, facts: "Your stay continues here", text: "", imageUrl: "" };
  }
  return {
    key: `hotel:${hotelId}`,
    kind: "hotel",
    title: name,
    facts: [
      starRating ? `${starRating}-star` : "",
      nights ? count(nights, "night") : "",
      room?.roomType?.trim(),
      room?.mealPlanType?.trim(),
    ]
      .filter(Boolean)
      .join(" · "),
    text: tidy(address ?? ""),
    imageUrl: images?.[0] ?? "",
  };
}

function toActivity({ activityId, title, durationHours, description, imageUrl }: ActivityRow): TripItem {
  return {
    key: `activity:${activityId}`,
    kind: "activity",
    title: tidy(title ?? ""),
    facts: durationHours ? count(durationHours, "hour") : "",
    text: plainText(description),
    imageUrl: imageUrl ?? "",
  };
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** The admin panel's editor saves some texts as HTML. */
export function plainText(html: Maybe<string>): string {
  return (html ?? "")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>|<\/(p|div|h\d|ul|ol)>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => entities[name])
    .split("\n")
    .map((line) => line.replace(/^\s*-\s+/, "• ").replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function noHotelMessage(days: number[]): string {
  return `No hotel is free on day ${days.join(", ")}. Try another departure date or fewer travellers.`;
}
