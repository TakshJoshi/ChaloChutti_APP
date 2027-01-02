import { api } from "@/lib/http/api";
import { photos, type Policy } from "@/modules/hotels/hotel-details";
import { toIsoDay } from "@/modules/search/dates";
import type { PackageSearch } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";

import { cityIds, placeName, splitRooms, tidy, type Stop } from "./package-results";

type ItemBase = { key: string; title: string; facts: string; text: string; imageUrl: string };
export type HotelItem = ItemBase & {
  kind: "hotel";
  /** The day the stay starts, which is where it can be changed. */
  dayId: number | null;
  stars: number;
  nights: number;
  city: string;
  room: string;
  /** Size, bed and view. */
  roomFacts: string;
  meals: string;
  photos: string[];
  /** A later night of a stay that started on an earlier day. */
  continues: boolean;
  /** Null when no room is free: another hotel has to be chosen. */
  chosen: { hotelUuid: string; ratePlanId: string } | null;
};
export type TransferItem = ItemBase & { kind: "transfer" };
/** Activities that come with the package can't be removed, only ones the user added. */
export type ActivityItem = ItemBase & { kind: "activity"; id: number; dayId: number | null; added: boolean };
export type TripItem = HotelItem | TransferItem | ActivityItem;

export type TripDay = { id: number | null; number: number; city: string; text: string; items: TripItem[] };

/** The same car drives the whole trip. */
export type TripCar = { name: string; facts: string; dayId: number; transferId: number; optionId: number };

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
  stops: Stop[];
  /** Set once the user has changed something. */
  instanceId: string | null;
  car: TripCar | null;
  /** Added to the prices of other hotels, cars and activities. */
  taxPercent: number;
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
    size?: Maybe<string>;
    bedType?: Maybe<string>;
    view?: Maybe<string>;
  }>;
  city?: Maybe<string>;
  images?: Maybe<string[]>;
};

type TransferRow = {
  transferId: number;
  transferOptionId?: Maybe<number>;
  from?: Maybe<string>;
  to?: Maybe<string>;
  category?: Maybe<string>;
  vehicle?: Maybe<{ name?: Maybe<string>; seats?: Maybe<number>; ac?: Maybe<boolean>; luggage?: Maybe<number> }>;
};

type ActivityRow = {
  activityId: number;
  title?: Maybe<string>;
  durationHours?: Maybe<number>;
  description?: Maybe<string>;
  imageUrl?: Maybe<string>;
  /** False for one the user added. */
  default?: Maybe<boolean>;
};

type DayRow = {
  itineraryDayId?: Maybe<number>;
  dayNumber: number;
  city?: Maybe<string>;
  description?: Maybe<string>;
  hotelIds?: Maybe<number[]>;
  transferIds?: Maybe<number[]>;
  activityIds?: Maybe<number[]>;
};

export type PackageResponse = {
  packageInstanceId?: Maybe<number>;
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
    summary?: Maybe<{ packageGstPercent?: Maybe<number> }>;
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
  instanceId: string | null,
  signal?: AbortSignal,
): Promise<PackageDetails> {
  const trip = { packageId: Number(packageId), travelDate: toIsoDay(search.date), rooms: splitRooms(search.travellers) };
  if (instanceId) {
    // The user's own version. Their choices also carry over to another date or group.
    const changed = await api<PackageResponse>("/customer/package/instance-details", {
      method: "POST",
      signal,
      body: { ...trip, packageInstanceId: Number(instanceId) },
    });
    return toDetails(packageId, changed);
  }
  const response = await api<PackageResponse>(`/customer/packages/${encodeURIComponent(packageId)}/details`, {
    method: "POST",
    signal,
    body: { ...trip, departureCityId: cityIds(search).departureCityId },
  });
  return toDetails(packageId, response);
}

export function toDetails(
  id: string,
  { packageInstanceId, packageInfo, images, pricing, masters, itinerary, policies }: PackageResponse,
): PackageDetails {
  const total = pricing?.finalPrice;
  if (!packageInfo?.packageName || !itinerary?.length || !total) throw new Error("This package is no longer available.");

  const hotels = new Map((masters?.hotels ?? []).map((row) => [row.hotelId, row]));
  const transfers = new Map((masters?.transfers ?? []).map((row) => [row.transferId, row]));
  const activities = new Map((masters?.activities ?? []).map((row) => [row.activityId, row]));

  const parts: PackageParts = { hotels: [], transfers: [], activities: [] };
  const daysWithoutHotel: number[] = [];
  let lastHotel: number | null = null;
  let car: TripCar | null = null;

  const days = itinerary.map((day): TripDay => {
    const items: TripItem[] = [];
    for (const transferId of day.transferIds ?? []) {
      const row = transfers.get(transferId);
      if (!row) continue;
      if (row.transferOptionId != null && !parts.transfers.some((part) => part.transferId === transferId)) {
        parts.transfers.push({ transferId, transferOptionId: row.transferOptionId });
      }
      if (!car && row.transferOptionId != null && day.itineraryDayId != null) {
        const { name, facts } = vehicle(row);
        car = { name, facts, dayId: day.itineraryDayId, transferId, optionId: row.transferOptionId };
      }
      items.push(toTransfer(row));
    }
    for (const hotelId of day.hotelIds ?? []) {
      const row = hotels.get(hotelId);
      const { roomId, ratePlanId } = row?.room ?? {};
      if (!row?.hotelUuid || roomId == null || ratePlanId == null) {
        daysWithoutHotel.push(day.dayNumber);
        if (lastHotel !== hotelId) items.push(noHotel(hotelId, day.itineraryDayId ?? null));
        lastHotel = hotelId;
        continue;
      }
      // A stay of several nights is listed on each of its days, but booked once.
      const sameStay = lastHotel === hotelId;
      if (!sameStay) parts.hotels.push({ dayNumber: day.dayNumber, hotelId, hotelUuid: row.hotelUuid, roomId, ratePlanId });
      lastHotel = hotelId;
      items.push(toHotel(row, sameStay, day.itineraryDayId ?? null));
    }
    for (const activityId of day.activityIds ?? []) {
      if (!parts.activities.some((part) => part.activityId === activityId)) parts.activities.push({ activityId });
      const row = activities.get(activityId);
      if (row?.title) items.push(toActivity(row, day.itineraryDayId ?? null));
    }
    return {
      id: day.itineraryDayId ?? null,
      number: day.dayNumber,
      city: placeName(day.city),
      text: plainText(day.description),
      items,
    };
  });

  return {
    id,
    instanceId: packageInstanceId == null ? null : String(packageInstanceId),
    car,
    taxPercent: pricing?.summary?.packageGstPercent ?? 0,
    name: tidy(packageInfo.packageName),
    images: [...new Set((images ?? []).flatMap(({ url }) => url?.trim() || []))],
    nights: packageInfo.durationNights ?? days.length - 1,
    days: packageInfo.durationDays ?? days.length,
    places: (packageInfo.destinations ?? []).flatMap(({ city, nights }) =>
      city?.trim() ? `${placeName(city)}${nights ? ` (${nights}N)` : ""}` : [],
    ),
    stops: (packageInfo.destinations ?? []).flatMap(({ city, nights }) =>
      city?.trim() ? { name: placeName(city), nights: nights ?? 0 } : [],
    ),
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
}

/** TEMPO_TRAVELLER → Tempo Traveller, but SUV stays. */
export const vehicleName = (name: Maybe<string>) => {
  const text = tidy((name ?? "").replace(/_/g, " "));
  return text.length > 3 ? placeName(text) : text;
};

const vehicle = ({ vehicle: car }: TransferRow) => ({
  name: vehicleName(car?.name) || "Car",
  facts: [car?.seats ? count(car.seats, "seat") : "", car?.ac ? "AC" : "", car?.luggage ? count(car.luggage, "bag") : ""]
    .filter(Boolean)
    .join(" · "),
});

function toTransfer(row: TransferRow): TransferItem {
  const { transferId, category, from, to } = row;
  const { name, facts } = vehicle(row);
  return {
    key: `transfer:${transferId}`,
    kind: "transfer",
    title: tidy(category ?? "") || [from, to].filter(Boolean).join(" to ") || "Transfer",
    facts: [row.vehicle?.name ? name : "", facts].filter(Boolean).join(" · "),
    text: "",
    imageUrl: "",
  };
}

const noHotel = (hotelId: number, dayId: number | null): HotelItem => ({
  key: `hotel:${hotelId}`,
  kind: "hotel",
  title: "No room free here",
  facts: "",
  text: "Choose another hotel, or change your date.",
  imageUrl: "",
  dayId,
  stars: 0,
  nights: 0,
  city: "",
  room: "",
  roomFacts: "",
  meals: "",
  photos: [],
  continues: false,
  chosen: null,
});

function toHotel(row: HotelRow, continues: boolean, dayId: number | null): HotelItem {
  const { hotelId, hotelUuid, hotelName, starRating, address, nights, room, images, city } = row;
  const view = room?.view && room.view !== "NO_VIEW" ? `${placeName(room.view.replace(/_/g, " "))} view` : "";
  return {
    key: `hotel:${hotelId}`,
    kind: "hotel",
    title: tidy(hotelName ?? "") || "Hotel",
    facts: "",
    text: tidy(address ?? ""),
    imageUrl: photos(images)[0] ?? "",
    photos: photos(images),
    nights: nights ?? 0,
    city: placeName(city),
    room: tidy(room?.roomType ?? ""),
    roomFacts: [room?.size?.trim().toLowerCase(), room?.bedType?.trim(), view].filter(Boolean).join(" · "),
    meals: room?.mealPlanType?.trim() ?? "",
    dayId,
    stars: starRating ?? 0,
    continues,
    chosen: { hotelUuid: hotelUuid ?? "", ratePlanId: String(room?.ratePlanId) },
  };
}

function toActivity(row: ActivityRow, dayId: number | null): ActivityItem {
  const { activityId, title, durationHours, description, imageUrl } = row;
  return {
    key: `activity:${activityId}`,
    kind: "activity",
    title: tidy(title ?? ""),
    facts: durationHours ? count(durationHours, "hour") : "",
    text: plainText(description),
    imageUrl: imageUrl ?? "",
    id: activityId,
    dayId,
    added: row.default === false,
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
