import { api } from "@/lib/http/api";
import { toIsoDay } from "@/modules/search/dates";
import type { PackageSearch } from "@/modules/search/package-search";
import type { Travellers } from "@/modules/search/travellers";

export type Stop = { name: string; nights: number };

export type PackageResult = {
  id: string;
  name: string;
  imageUrl: string;
  nights: number;
  days: number;
  stops: Stop[];
  /** What is included, e.g. "3 Star Hotels", "Transfers". */
  includes: string[];
  activities: string[];
  /** For the whole group. */
  total: number;
  perAdult: number;
};

export const budgets = [
  { label: "Under ₹25,000", min: null, max: 24999.99 },
  { label: "₹25,000–₹49,999", min: 25000, max: 49999.99 },
  { label: "₹50,000 and up", min: 50000, max: null },
];
export const durations = [
  { label: "1–3 nights", min: 1, max: 3 },
  { label: "4–6 nights", min: 4, max: 6 },
  { label: "7 nights or more", min: 7, max: null },
];

export type PackageFilters = {
  budget: (typeof budgets)[number] | null;
  duration: (typeof durations)[number] | null;
  stars: number[];
};
export const noPackageFilters: PackageFilters = { budget: null, duration: null, stars: [] };

export type PackageSort =
  | "PRICE_LOW_TO_HIGH"
  | "PRICE_HIGH_TO_LOW"
  | "DURATION_LOW_TO_HIGH"
  | "DURATION_HIGH_TO_LOW";

export type PackageQuery = { search: PackageSearch; filters: PackageFilters; sort: PackageSort };
export type PackageResultsPage = { packages: PackageResult[]; total: number; nextPage: number | null };

/** The API wants every room spelled out; the form only asks for totals. */
export function splitRooms({ rooms, adults, childAges }: Travellers) {
  const list = Array.from({ length: rooms }, (_, index) => ({
    adults: Math.floor(adults / rooms) + (index < adults % rooms ? 1 : 0),
    childAges: [] as number[],
  }));
  // Children go to the rooms with the fewest adults first, which are the last ones.
  childAges.forEach((age, index) => {
    if (age !== null) list[rooms - 1 - (index % rooms)].childAges.push(age);
  });
  return list.map((room) => ({ ...room, children: room.childAges.length }));
}

/**
 * Despite its name, the server uses `departureCityId` for the place you travel to,
 * and the web panel sends it that way too. It ignores `cityId`, the "from" city.
 */
export const cityIds = ({ from, to }: Pick<PackageSearch, "from" | "to">) => ({
  cityId: from.id ? Number(from.id) : null,
  departureCityId: to?.id ? Number(to.id) : null,
});

type PackageRow = {
  packageId?: number;
  packageName?: string | null;
  coverImageUrl?: string | null;
  durationDays?: number | null;
  durationNights?: number | null;
  destinations?: { destinationName?: string | null; nights?: number | null }[] | null;
  cityActivities?: { activityNames?: string[] | null }[] | null;
  hasFlights?: boolean | null;
  hasAirportTransfer?: boolean | null;
  hasIntercityTransfer?: boolean | null;
  hasMeals?: boolean | null;
  hotelCategorySummary?: string | null;
  totalPricePerAdult?: number | null;
  totalPrice?: number | null;
};

const PAGE_SIZE = 10;
const ACTIVITIES_SHOWN = 3;

export async function getPackageResults(
  query: PackageQuery,
  page: number,
  signal?: AbortSignal,
): Promise<PackageResultsPage> {
  const { search, filters, sort } = query;
  const response = await api<{ packages?: PackageRow[] | null; totalPackages?: number; hasMore?: boolean }>(
    "/customer/packages/search/listpackage",
    {
      method: "POST",
      signal,
      body: {
        ...cityIds(search),
        travelDate: toIsoDay(search.date),
        rooms: splitRooms(search.travellers),
        starRatings: filters.stars,
        minBudget: filters.budget?.min ?? null,
        maxBudget: filters.budget?.max ?? null,
        minDuration: filters.duration?.min ?? null,
        maxDuration: filters.duration?.max ?? null,
        packageTypes: [],
        sort,
        page,
        size: PAGE_SIZE,
      },
    },
  );
  const packages = (response.packages ?? []).flatMap((row) => toResult(row, search.travellers) ?? []);
  return {
    packages,
    total: response.totalPackages ?? packages.length,
    nextPage: response.hasMore ? page + 1 : null,
  };
}

/** "4 Star, 3 Star, 2 Star Hotels" → "2 to 4-star hotels" */
function hotelStars(summary: string | null | undefined): string {
  const stars = (summary?.match(/\d+(?= star)/gi) ?? []).map(Number);
  if (!stars.length) return summary?.trim() ?? "";
  const [from, to] = [Math.min(...stars), Math.max(...stars)];
  return from === to ? `${to}-star hotels` : `${from} to ${to}-star hotels`;
}

function toResult(row: PackageRow, { adults }: Travellers): PackageResult | null {
  // A package without a price can't be booked, so don't show it as free.
  if (row.packageId == null || !row.packageName || !row.totalPrice) return null;
  return {
    id: String(row.packageId),
    name: tidy(row.packageName),
    imageUrl: row.coverImageUrl ?? "",
    nights: row.durationNights ?? 0,
    days: row.durationDays ?? 0,
    stops: (row.destinations ?? []).flatMap(({ destinationName, nights }) =>
      destinationName?.trim() ? { name: placeName(destinationName), nights: nights ?? 0 } : [],
    ),
    includes: [
      row.hasFlights ? "Flights" : "",
      hotelStars(row.hotelCategorySummary),
      row.hasMeals ? "Meals" : "",
      row.hasAirportTransfer || row.hasIntercityTransfer ? "Transfers" : "",
    ].filter(Boolean),
    activities: (row.cityActivities ?? [])
      .flatMap(({ activityNames }) => activityNames ?? [])
      .map(tidy)
      .filter(Boolean)
      .slice(0, ACTIVITIES_SHOWN),
    total: row.totalPrice,
    perAdult: row.totalPricePerAdult || row.totalPrice / adults,
  };
}

/** Names typed in the admin panel often have double spaces. */
export const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** SHIMLA → Shimla. Some names are typed in capitals. */
export function placeName(name: string | null | undefined): string {
  const text = tidy(name ?? "");
  return text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s-])\S/g, (start) => start.toUpperCase()) : text;
}
