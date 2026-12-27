import { env } from "@/config/env";
import { api } from "@/lib/http/api";
import type { ApiResponse } from "@/lib/http/send";
import { toIsoDay } from "@/modules/search/dates";
import type { HotelSearch } from "@/modules/search/hotel-search";

import { sampleDetails, sampleReviews } from "./sample-details";

export type RatePlan = {
  id: string;
  name: string;
  inclusions: string[];
  /** Per night, for all `rooms`, before taxes. */
  price: number;
  originalPrice: number | null;
  taxes: number;
  /** The whole stay with taxes, or null when the API leaves it out. */
  total: number | null;
  /** Rooms the price covers. Can be more than asked for when the group needs them. */
  rooms: number;
};

export type Room = {
  id: string;
  name: string;
  description: string;
  images: string[];
  /** Size, bed and view, e.g. "180 sq ft". */
  facts: string[];
  amenities: string[];
  /** Cheapest first, and never empty. */
  plans: RatePlan[];
};

export type Policy = { title: string; lines: string[] };

export type HotelDetails = {
  id: string;
  name: string;
  description: string;
  stars: number;
  city: string;
  address: string;
  images: string[];
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  policies: Policy[];
  /** Rooms that can be booked for the chosen stay, cheapest first. */
  rooms: Room[];
};

export type Review = {
  id: string;
  rating: number;
  name: string;
  title: string;
  text: string;
  /** Traveller type, room and month. */
  about: string;
  reply: string;
};

export type ReviewsPage = { reviews: Review[]; total: number; nextPage: number | null };
export type ReviewSummary = { rating: number; label: string; count: number };

type Maybe<T> = T | null | undefined;

type InfoResponse = {
  effectiveRooms?: Maybe<number>;
  hotelInfo?: Maybe<{
    id?: string;
    name?: string;
    description?: Maybe<string>;
    starRating?: Maybe<number>;
    images?: Maybe<string[]>;
    address?: Maybe<string>;
    city?: Maybe<string>;
    checkInTime?: Maybe<string>;
    checkOutTime?: Maybe<string>;
  }>;
  hotelAmenities?: Maybe<{ amenities?: Maybe<{ label?: Maybe<string> }[]> }>;
  hotelPolicy?: Maybe<PolicyRow>;
  rooms?: Maybe<RoomRow[]>;
};

type Rules = Maybe<Record<string, Maybe<boolean>>>;

type PolicyRow = {
  cancellation?: Maybe<{ cancellationText?: Maybe<string>; freeCancelBeforeHours?: Maybe<number> }>;
  identityProof?: Maybe<{ acceptableIdProofs?: Maybe<string[]> }>;
  mealPolicy?: Maybe<Record<string, Maybe<number>>>;
  guestProfile?: Rules;
  extraBedPolicy?: Rules;
  infantPolicy?: Rules;
  petPolicy?: Rules;
  propertyRestrictions?: Rules;
  customPolicy?: Maybe<unknown[]>;
};

type RoomRow = {
  roomId?: string;
  roomName?: Maybe<string>;
  description?: Maybe<string>;
  images?: Maybe<string[]>;
  roomDetails?: Maybe<{ bedType?: Maybe<string>; roomSizeSqFt?: Maybe<number>; view?: Maybe<string> }>;
  amenities?: Maybe<string[]>;
  ratePlans?: Maybe<PlanRow[]>;
};

type PlanRow = {
  ratePlanId?: string;
  planName?: Maybe<string>;
  mealPlanType?: Maybe<string>;
  inclusions?: Maybe<string[]>;
  pricing?: Maybe<{
    discountedPrice?: Maybe<number>;
    strikeThroughPrice?: Maybe<number>;
    taxes?: Maybe<number>;
    finalPayable?: Maybe<number>;
  }>;
  availability?: Maybe<{ available?: Maybe<boolean>; effectiveRooms?: Maybe<number> }>;
};

export async function getHotelDetails(
  hotelId: string,
  { checkIn, checkOut, travellers }: HotelSearch,
  signal?: AbortSignal,
): Promise<HotelDetails> {
  if (env.usesSampleData) return sampleDetails(hotelId);
  const params = new URLSearchParams({
    checkIn: toIsoDay(checkIn),
    checkOut: toIsoDay(checkOut),
    rooms: String(travellers.rooms),
    adults: String(travellers.adults),
    children: String(travellers.childAges.length),
  });
  travellers.childAges.forEach((age) => params.append("childAge", String(age)));
  const response = await api<InfoResponse>(`/customer/hotels/${encodeURIComponent(hotelId)}/info?${params}`, {
    signal,
  });

  const info = response.hotelInfo;
  if (!info?.name) throw new Error("This hotel is no longer available.");
  return {
    id: info.id ?? hotelId,
    name: info.name.trim(),
    description: info.description?.trim() ?? "",
    stars: info.starRating ?? 0,
    city: info.city ?? "",
    address: info.address ?? "",
    images: photos(info.images),
    amenities: unique((response.hotelAmenities?.amenities ?? []).map(({ label }) => label)),
    checkInTime: clockTime(info.checkInTime),
    checkOutTime: clockTime(info.checkOutTime),
    policies: toPolicies(response.hotelPolicy ?? {}),
    rooms: (response.rooms ?? [])
      .flatMap((row) => toRoom(row, response.effectiveRooms) ?? [])
      .sort((a, b) => a.plans[0].price - b.plans[0].price),
  };
}

const unique = (values: Maybe<string>[]) => [
  ...new Set(values.flatMap((value) => value?.trim() || [])),
];

/** The gallery can also hold videos, which an image view can't show. */
const photos = (urls: Maybe<string[]>) =>
  unique(urls ?? []).filter((url) => !/\.(mp4|webm|og[gv]|mov|m4v)([?#]|$)/i.test(url));

/** VALLEY_VIEW → Valley view */
function words(code: string): string {
  const text = code.trim().replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 14:00 → 2:00 PM */
export function clockTime(time: Maybe<string>): string {
  const [, hour, minute] = /^(\d{1,2}):(\d{2})/.exec(time ?? "") ?? [];
  if (!hour) return time ?? "";
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}`;
}

function toRoom(row: RoomRow, quotedRooms: Maybe<number>): Room | null {
  const plans = (row.ratePlans ?? [])
    .flatMap((plan) => toPlan(plan, quotedRooms) ?? [])
    .sort((a, b) => a.price - b.price);
  if (!row.roomId || !plans.length) return null;
  const { roomSizeSqFt, bedType, view } = row.roomDetails ?? {};
  return {
    id: row.roomId,
    name: row.roomName?.trim() || "Room",
    description: row.description?.trim() ?? "",
    images: photos(row.images),
    facts: [
      roomSizeSqFt ? `${roomSizeSqFt} sq ft` : "",
      bedType ?? "",
      view && view !== "NO_VIEW" ? `${words(view)} view` : "",
    ].filter(Boolean),
    amenities: unique(row.amenities ?? []),
    plans,
  };
}

function toPlan(row: PlanRow, quotedRooms: Maybe<number>): RatePlan | null {
  const { pricing, availability } = row;
  // A plan without a price can't be booked, so don't show it as free.
  if (!row.ratePlanId || !pricing?.discountedPrice || availability?.available === false) return null;
  return {
    id: row.ratePlanId,
    name: row.mealPlanType?.trim() || row.planName?.trim() || "Standard rate",
    inclusions: unique(row.inclusions ?? []),
    price: pricing.discountedPrice,
    originalPrice: pricing.strikeThroughPrice || null,
    taxes: pricing.taxes ?? 0,
    total: pricing.finalPayable || null,
    rooms: availability?.effectiveRooms ?? quotedRooms ?? 1,
  };
}

const idNames: Record<string, string> = {
  AADHAR: "Aadhaar",
  AADHAAR: "Aadhaar",
  DRIVING_LICENSE: "Driving licence",
  VOTER_ID: "Voter ID",
  PAN_CARD: "PAN card",
};

/** Rules the hotel hasn't answered (null) are left out. */
const rule = (value: Maybe<boolean>, yes: string, no: string) =>
  typeof value === "boolean" ? (value ? yes : no) : "";

function toPolicies(row: PolicyRow): Policy[] {
  const { guestProfile, extraBedPolicy, infantPolicy, petPolicy, propertyRestrictions, mealPolicy } = row;
  const freeHours = row.cancellation?.freeCancelBeforeHours;
  const meal = (name: string, price: Maybe<number>) => (price ? `${name}: ₹${price} on request` : "");
  const policies: Policy[] = [
    {
      title: "Cancellation",
      lines: [
        row.cancellation?.cancellationText?.trim() ||
          (freeHours
            ? `Free cancellation up to ${freeHours} hours before check-in.`
            : row.cancellation
              ? "No free cancellation."
              : ""),
      ],
    },
    {
      title: "Guests",
      lines: [
        rule(guestProfile?.unmarriedCouplesAllowed, "Unmarried couples allowed", "Unmarried couples not allowed"),
        rule(guestProfile?.below18Allowed, "Guests under 18 allowed", "Guests under 18 not allowed"),
        rule(guestProfile?.onlyMaleGroupAllowed, "Male-only groups allowed", "Male-only groups not allowed"),
      ],
    },
    {
      title: "Accepted ID",
      lines: [unique((row.identityProof?.acceptableIdProofs ?? []).map((id) => idNames[id] ?? words(id))).join(", ")],
    },
    {
      title: "Extra beds and infants",
      lines: [
        rule(extraBedPolicy?.adultExtraBedAllowed, "Extra beds for adults", "No extra beds for adults"),
        rule(extraBedPolicy?.childExtraBedAllowed, "Extra beds for children", "No extra beds for children"),
        rule(extraBedPolicy?.extraBedIncludedInRate, "Extra bed included in the rate", "Extra bed charged separately"),
        rule(infantPolicy?.infantAllowedFree, "Infants stay free", "Infants are charged"),
        rule(infantPolicy?.infantComplimentaryFood, "Free food for infants", "Infant food is charged"),
      ],
    },
    {
      title: "Meals",
      lines: [
        meal("Breakfast", mealPolicy?.breakfastPrice),
        meal("Lunch", mealPolicy?.lunchPrice),
        meal("Dinner", mealPolicy?.dinnerPrice),
      ],
    },
    {
      title: "Pets and restrictions",
      lines: [
        rule(petPolicy?.petsAllowed, "Pets allowed", "Pets not allowed"),
        rule(petPolicy?.petsLivingOnProperty, "Pets live on the property", ""),
        rule(propertyRestrictions?.smokingAllowed, "Smoking allowed", "Smoking not allowed"),
        rule(propertyRestrictions?.privatePartiesAllowed, "Private parties allowed", "Private parties not allowed"),
        rule(propertyRestrictions?.outsideVisitorsAllowed, "Outside visitors allowed", "Outside visitors not allowed"),
        rule(propertyRestrictions?.wheelchairAccessible, "Wheelchair accessible", "Not wheelchair accessible"),
      ],
    },
    {
      title: "Other rules",
      lines: (row.customPolicy ?? []).map((item) => (typeof item === "string" ? item.trim() : "")),
    },
  ];
  return policies
    .map(({ title, lines }) => ({ title, lines: lines.filter(Boolean) }))
    .filter(({ lines }) => lines.length);
}

type SummaryRow = { overallRating?: Maybe<number>; ratingLabel?: Maybe<string>; ratingsCount?: Maybe<number> };

/** Null when nobody has rated the hotel yet. */
export async function getReviewSummary(hotelId: string, signal?: AbortSignal): Promise<ReviewSummary | null> {
  if (env.usesSampleData) return sampleReviews(hotelId).summary;
  const { data } = await api<ApiResponse<Maybe<SummaryRow>>>(
    `/customer/hotels/${encodeURIComponent(hotelId)}/reviews/summary`,
    { signal },
  );
  if (!data?.overallRating) return null;
  return { rating: data.overallRating, label: data.ratingLabel ?? "", count: data.ratingsCount ?? 0 };
}

type ReviewRow = {
  id?: string;
  overallRating?: Maybe<number>;
  title?: Maybe<string>;
  reviewText?: Maybe<string>;
  reviewerName?: Maybe<string>;
  travellerTypeLabel?: Maybe<string>;
  travelMonth?: Maybe<string>;
  roomType?: Maybe<string>;
  reply?: Maybe<{ replyText?: Maybe<string> }>;
};

const REVIEWS_PER_PAGE = 5;

export async function getReviews(hotelId: string, page: number, signal?: AbortSignal): Promise<ReviewsPage> {
  if (env.usesSampleData) return sampleReviews(hotelId).page;
  const { data } = await api<ApiResponse<Maybe<{ items?: Maybe<ReviewRow[]>; totalElements?: Maybe<number> }>>>(
    `/customer/hotels/${encodeURIComponent(hotelId)}/reviews?page=${page}&size=${REVIEWS_PER_PAGE}&sort=RECENT`,
    { signal },
  );
  const total = data?.totalElements ?? 0;
  return {
    total,
    nextPage: (page + 1) * REVIEWS_PER_PAGE < total ? page + 1 : null,
    reviews: (data?.items ?? []).flatMap((row) => {
      if (!row.id || !row.overallRating) return [];
      const title = row.title?.trim() ?? "";
      const text = row.reviewText?.trim() ?? "";
      return {
        id: row.id,
        rating: row.overallRating,
        name: row.reviewerName?.trim() || "Guest",
        title,
        // Short reviews often repeat the title.
        text: text === title ? "" : text,
        about: [row.travellerTypeLabel, row.roomType, row.travelMonth].filter(Boolean).join(" · "),
        reply: row.reply?.replyText?.trim() ?? "",
      };
    }),
  };
}
