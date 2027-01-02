import { api } from "@/lib/http/api";
import { photos } from "@/modules/hotels/hotel-details";
import { toIsoDay } from "@/modules/search/dates";
import type { PackageSearch } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";

import {
  plainText,
  toDetails,
  vehicleName as readableName,
  type HotelItem,
  type PackageDetails,
  type PackageResponse,
} from "./package-details";
import { placeName, splitRooms, tidy } from "./package-results";

type Maybe<T> = T | null | undefined;

// The server works these out on the spot, which can take a while.
const TIMEOUT_MS = 60_000;

/** One change to a package. The server takes them one at a time. */
export type Change = { dayId: number } & (
  | { hotelUpdate: { hotelId: string; roomId: string; ratePlanId: number } }
  | { transferUpdate: { transferId: number; transferOptionId: number } }
  | { activityUpdate: { addActivityIds?: number[]; removeActivityIds?: number[] } }
);

const request = (trip: PackageDetails, search: PackageSearch, dayId: number) => ({
  packageId: Number(trip.id),
  packageInstanceId: trip.instanceId ? Number(trip.instanceId) : null,
  itineraryDayId: dayId,
  travelDate: toIsoDay(search.date),
  rooms: splitRooms(search.travellers),
});

/** Makes the change, and gives back the whole package with its new price. */
export async function changePackage(trip: PackageDetails, search: PackageSearch, { dayId, ...change }: Change) {
  const response = await api<PackageResponse>("/customer/package/update", {
    method: "POST",
    timeoutMs: TIMEOUT_MS,
    body: { ...request(trip, search, dayId), ...change },
  });
  return toDetails(trip.id, response);
}

/** What choosing it does to the total, with tax. Null when that can't be told beforehand. */
export type PriceChange = number | null;

type HotelRow = {
  hotelInfo?: Maybe<{
    id?: string;
    name?: Maybe<string>;
    starRating?: Maybe<number>;
    locality?: Maybe<string>;
    city?: Maybe<string>;
    images?: Maybe<string[]>;
  }>;
  rooms?: Maybe<RoomRow[]>;
};
type RoomRow = {
  roomId?: string;
  roomName?: Maybe<string>;
  images?: Maybe<string[]>;
  roomDetails?: Maybe<{ bedType?: Maybe<string>; roomSizeSqFt?: Maybe<number>; view?: Maybe<string> }>;
  ratePlans?: Maybe<
    {
      ratePlanId?: string;
      planName?: Maybe<string>;
      mealPlanType?: Maybe<string>;
      pricing?: Maybe<{ finalPayable?: Maybe<number>; markupAmount?: Maybe<number> }>;
      availability?: Maybe<{ available?: Maybe<boolean> }>;
    }[]
  >;
};

export type RoomOption = {
  key: string;
  roomId: string;
  ratePlanId: string;
  name: string;
  /** Size, bed and view. */
  facts: string;
  imageUrl: string;
  meals: string;
  priceChange: PriceChange;
  current: boolean;
};
export type HotelOption = {
  id: string;
  name: string;
  stars: number;
  area: string;
  imageUrl: string;
  current: boolean;
  /** Its cheapest room, which `priceChange` is for. */
  room: { roomId: string; ratePlanId: string; name: string; meals: string };
  priceChange: PriceChange;
  /** Price changes by rate plan, for the rooms the server priced as part of a package. */
  known: Record<string, PriceChange>;
};

type Plan = { roomId: string; roomName: string; facts: string; imageUrl: string; id: string; meals: string; cost: number };

function roomFacts(details: RoomRow["roomDetails"]): string {
  const { roomSizeSqFt, bedType, view } = details ?? {};
  return [
    roomSizeSqFt ? `${roomSizeSqFt} sq ft` : "",
    bedType?.trim(),
    view && view !== "NO_VIEW" ? `${placeName(view.replace(/_/g, " "))} view` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Rooms that can be booked, with their cost for the whole stay before the package's tax. */
const plansOf = (rooms: Maybe<RoomRow[]>): Plan[] =>
  (rooms ?? []).flatMap(({ roomId, roomName, images, roomDetails, ratePlans }) =>
    (ratePlans ?? []).flatMap(({ ratePlanId, planName, mealPlanType, pricing, availability }) =>
      roomId && ratePlanId && pricing?.finalPayable && availability?.available !== false
        ? {
            roomId,
            roomName: tidy(roomName ?? "") || "Room",
            facts: roomFacts(roomDetails),
            imageUrl: photos(images)[0] ?? "",
            id: ratePlanId,
            meals: mealPlanType?.trim() || planName?.trim() || "",
            cost: pricing.finalPayable + (pricing.markupAmount ?? 0),
          }
        : [],
    ),
  );

const difference = (cost: number, currentCost: number | null, { taxPercent }: PackageDetails): PriceChange =>
  currentCost === null ? null : (cost - currentCost) * (1 + taxPercent / 100);

export async function getHotelOptions(
  trip: PackageDetails,
  search: PackageSearch,
  item: HotelItem,
  signal?: AbortSignal,
): Promise<HotelOption[]> {
  const { hotels } = await api<{ hotels?: Maybe<HotelRow[]> }>("/customer/packages/hotel/options", {
    method: "POST",
    signal,
    timeoutMs: TIMEOUT_MS,
    body: request(trip, search, item.dayId!),
  });
  const rows = (hotels ?? []).map(({ hotelInfo, rooms }) => ({ info: hotelInfo, plans: plansOf(rooms) }));
  const currentCost =
    rows
      .find(({ info }) => info?.id === item.chosen?.hotelUuid)
      ?.plans.find(({ id }) => id === item.chosen?.ratePlanId)?.cost ?? null;
  return rows
    .flatMap(({ info, plans }) => {
      if (!info?.id || !info.name || !plans.length) return [];
      const current = info.id === item.chosen?.hotelUuid;
      const room =
        (current && plans.find(({ id }) => id === item.chosen?.ratePlanId)) ||
        plans.reduce((best, plan) => (plan.cost < best.cost ? plan : best));
      return {
        id: info.id,
        name: tidy(info.name),
        stars: info.starRating ?? 0,
        area: [info.locality?.trim(), info.city?.trim()].filter(Boolean).join(", "),
        imageUrl: photos(info.images)[0] ?? "",
        current,
        room: { roomId: room.roomId, ratePlanId: room.id, name: room.roomName, meals: room.meals },
        priceChange: difference(room.cost, currentCost, trip),
        known: Object.fromEntries(plans.map(({ id, cost }) => [id, difference(cost, currentCost, trip)])),
      };
    })
    .sort((a, b) => Number(b.current) - Number(a.current));
}

/**
 * Every room of one hotel. The list of hotels only comes with some of them, but this
 * answer has the hotel's own prices, which are not what a package charges.
 */
export async function getRoomOptions(
  trip: PackageDetails,
  search: PackageSearch,
  item: HotelItem,
  hotel: HotelOption,
  signal?: AbortSignal,
): Promise<RoomOption[]> {
  const { rooms } = await api<HotelRow>(`/customer/packages/hotel/${encodeURIComponent(hotel.id)}/details`, {
    method: "POST",
    signal,
    timeoutMs: TIMEOUT_MS,
    body: request(trip, search, item.dayId!),
  });
  return plansOf(rooms)
    .sort((a, b) => a.cost - b.cost)
    .map(({ roomId, roomName, facts, imageUrl, id, meals }) => ({
      key: `${roomId}-${id}`,
      roomId,
      ratePlanId: id,
      name: roomName,
      facts,
      imageUrl,
      meals,
      priceChange: hotel.known[id] ?? null,
      current: hotel.current && id === item.chosen?.ratePlanId,
    }));
}

export type CarOption = { id: number; name: string; facts: string; priceChange: PriceChange; current: boolean };

export async function getCarOptions(
  trip: PackageDetails,
  search: PackageSearch,
  signal?: AbortSignal,
): Promise<CarOption[]> {
  type Row = { id?: number; vehicleName?: Maybe<string>; maxPax?: Maybe<number>; finalPrice?: Maybe<number> };
  const answer = await api<Maybe<{ options?: Maybe<Row[]> } | Row[]>>(
    `/customer/packages/${encodeURIComponent(trip.id)}/transfers`,
    { signal, timeoutMs: TIMEOUT_MS },
  );
  const rows = Array.isArray(answer) ? answer : (answer?.options ?? []);
  const currentCost = rows.find(({ id }) => id === trip.car?.optionId)?.finalPrice ?? null;
  const people = search.travellers.adults + search.travellers.childAges.length;
  return rows
    .flatMap((row) => {
      const { id, maxPax, finalPrice } = row;
      const current = id === trip.car?.optionId;
      // Everyone has to fit, but never hide the car the package has now.
      if (id == null || !finalPrice || (!current && maxPax && maxPax < people)) return [];
      return {
        id,
        name: readableName(row.vehicleName) || "Car",
        facts: maxPax ? `Up to ${count(maxPax, "person", "people")}` : "",
        priceChange: difference(finalPrice, currentCost, trip),
        current,
      };
    })
    .sort((a, b) => (a.priceChange ?? 0) - (b.priceChange ?? 0));
}

export type ActivityOption = { id: number; title: string; facts: string; text: string; imageUrl: string; price: number };

export async function getActivityOptions(
  trip: PackageDetails,
  search: PackageSearch,
  dayId: number,
  signal?: AbortSignal,
): Promise<ActivityOption[]> {
  type Row = {
    activityId?: number;
    title?: Maybe<string>;
    durationHours?: Maybe<number>;
    description?: Maybe<string>;
    imageUrl?: Maybe<string>;
    finalPrice?: Maybe<number>;
    totalFare?: Maybe<number>;
  };
  const { activities } = await api<{ activities?: Maybe<Row[]> }>("/customer/packages/activity/options", {
    method: "POST",
    signal,
    timeoutMs: TIMEOUT_MS,
    body: request(trip, search, dayId),
  });
  // The server also offers what the trip already has, under another ID.
  const planned = new Set(
    trip.itinerary.flatMap(({ items }) => items.map(({ title }) => title.toLowerCase())),
  );
  return (activities ?? []).flatMap((row) => {
    const title = tidy(row.title ?? "");
    const price = row.finalPrice ?? row.totalFare;
    if (row.activityId == null || !title || price == null || planned.has(title.toLowerCase())) return [];
    return {
      id: row.activityId,
      title,
      facts: row.durationHours ? count(row.durationHours, "hour") : "",
      text: plainText(row.description),
      imageUrl: row.imageUrl ?? "",
      price: price * (1 + trip.taxPercent / 100),
    };
  });
}
