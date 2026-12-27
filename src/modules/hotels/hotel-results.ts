import { env } from "@/config/env";
import { api } from "@/lib/http/api";
import { toIsoDay } from "@/modules/search/dates";
import type { HotelSearch } from "@/modules/search/hotel-search";

import { searchSampleHotels } from "./sample-results";

export type HotelResult = {
  id: string;
  name: string;
  city: string;
  area: string;
  landmark: string;
  stars: number;
  type: PropertyType | null;
  rating: number | null;
  imageUrl: string;
  /** Per night, for all `rooms`, before taxes. */
  price: number;
  originalPrice: number | null;
  taxes: number;
  /** Rooms the price covers. Can be more than asked for when the group needs them. */
  rooms: number;
};

export type PropertyType = "HOTEL" | "RESORT" | "HOMESTAY";

export const propertyTypes: { value: PropertyType; label: string }[] = [
  { value: "HOTEL", label: "Hotel" },
  { value: "RESORT", label: "Resort" },
  { value: "HOMESTAY", label: "Homestay" },
];

export const priceBands = [
  { label: "Under ₹2,000", min: 0, max: 1999.99 },
  { label: "₹2,000–₹4,999", min: 2000, max: 4999.99 },
  { label: "₹5,000–₹9,999", min: 5000, max: 9999.99 },
  { label: "₹10,000 and up", min: 10000, max: null },
];

export type PriceBand = (typeof priceBands)[number];

export type HotelFilters = {
  // The API takes one price range and one property type, but several star ratings.
  price: PriceBand | null;
  type: PropertyType | null;
  stars: number[];
};

export const noFilters: HotelFilters = { price: null, type: null, stars: [] };

export type HotelSort = "POPULARITY" | "PRICE_ASC" | "PRICE_DESC" | "RATING_DESC" | "PRICE_ASC_RATING_DESC";

export type HotelQuery = {
  search: HotelSearch;
  filters: HotelFilters;
  /** Null keeps the API's own order, which puts a hotel searched by name first. */
  sort: HotelSort | null;
};

export type HotelResultsPage = {
  hotels: HotelResult[];
  /** Null when the API's total can't be trusted. */
  total: number | null;
  nextPage: number | null;
};

type HotelRow = {
  hotelId?: string;
  hotelName?: string;
  city?: string | null;
  location?: string | null;
  landmark?: string | null;
  starRating?: number | null;
  propertyType?: string | null;
  discountedPrice?: number | null;
  strikeThroughPrice?: number | null;
  taxes?: number | null;
  effectiveRooms?: number | null;
  hotelCoverImage?: string | null;
  userRating?: number | null;
  rating?: { overallRating?: number | null } | null;
};

type ResultsResponse = {
  totalHotels?: number;
  hasMore?: boolean;
  effectiveRooms?: number | null;
  hotels?: HotelRow[];
};

export async function getHotelResults(
  query: HotelQuery,
  firstPage: number,
  signal?: AbortSignal,
): Promise<HotelResultsPage> {
  if (env.usesSampleData) return searchSampleHotels(query);

  // Unsorted pages leave out hotels that are full, so a page can be empty while
  // later ones are not. Keep going until there is something to show.
  for (let page = firstPage; ; page++) {
    const response = await api<ResultsResponse>(`/customer/hotels/search/results?${toQueryString(query, page)}`, {
      signal,
    });
    const hotels = (response.hotels ?? []).flatMap((row) => toResult(row, response.effectiveRooms) ?? []);
    if (hotels.length || !response.hasMore) {
      return {
        hotels,
        // Unsorted totals count hotels that are full, too.
        total: query.sort ? (response.totalHotels ?? null) : null,
        nextPage: response.hasMore ? page + 1 : null,
      };
    }
  }
}

function toQueryString({ search, filters, sort }: HotelQuery, page: number): string {
  const { place, checkIn, checkOut, travellers } = search;
  const params = new URLSearchParams({
    type: place.type,
    value: place.type === "HOTEL" && place.id ? place.id : place.name,
    checkIn: toIsoDay(checkIn),
    checkOut: toIsoDay(checkOut),
    rooms: String(travellers.rooms),
    adults: String(travellers.adults),
    children: String(travellers.childAges.length),
  });
  travellers.childAges.forEach((age) => params.append("childAge", String(age)));
  if (filters.price) {
    params.append("minPrice", String(filters.price.min));
    if (filters.price.max !== null) params.append("maxPrice", String(filters.price.max));
  }
  if (filters.type) params.append("propertyType", filters.type);
  filters.stars.forEach((stars) => params.append("starRating", String(stars)));
  if (sort) params.append("sort", sort);
  params.append("page", String(page));
  params.append("size", "10");
  return params.toString();
}

function toResult(row: HotelRow, quotedRooms: number | null | undefined): HotelResult | null {
  // A hotel without a price can't be booked, so don't show it as free.
  if (!row.hotelId || !row.hotelName || !row.discountedPrice) return null;
  return {
    id: row.hotelId,
    name: row.hotelName,
    city: row.city ?? "",
    area: row.location ?? "",
    landmark: row.landmark ?? "",
    stars: row.starRating ?? 0,
    type: propertyTypes.find(({ value }) => value === row.propertyType)?.value ?? null,
    rating: row.rating?.overallRating || row.userRating || null,
    imageUrl: row.hotelCoverImage ?? "",
    price: row.discountedPrice,
    originalPrice: row.strikeThroughPrice || null,
    taxes: row.taxes ?? 0,
    rooms: row.effectiveRooms ?? quotedRooms ?? 1,
  };
}
