import { env } from "@/config/env";
import { api } from "@/lib/http/api";

import { sampleHotels, samplePackages } from "./sample-listings";

/** A hotel or package as shown on a card. */
export type Listing = {
  /** Unique across hotels and packages. */
  key: string;
  kind: "hotel" | "package";
  title: string;
  place: string;
  imageUrl: string;
  price: number | null;
  /** Text on the photo: the guest rating, star class or number of nights. */
  badge: string | null;
  badgeHasStar: boolean;
};

type HotelRow = {
  hotelId?: string;
  hotelName?: string;
  city?: string | null;
  starRating?: number | null;
  userRating?: number | null;
  hotelCoverImage?: string | null;
  finalPrice?: number | null;
};

type PackageRow = {
  packageId?: number;
  packageName?: string;
  destination?: string | null;
  duration?: { nights?: number | null } | null;
  coverImageUrl?: string | null;
  fromPrice?: number | null;
};

const LIMIT = 10;

export async function getPopularHotels(signal?: AbortSignal): Promise<Listing[]> {
  if (env.usesSampleData) return sampleHotels;
  const { hotels } = await api<{ hotels?: HotelRow[] }>(
    `/customer/hotels/recommendations?limit=${LIMIT}`,
    { signal },
  );
  return (hotels ?? []).flatMap((row) => {
    if (!row.hotelId || !row.hotelName) return [];
    const badge = row.userRating
      ? row.userRating.toFixed(1)
      : row.starRating
        ? `${row.starRating}-star`
        : null;
    return {
      key: `hotel:${row.hotelId}`,
      kind: "hotel",
      title: row.hotelName,
      place: row.city ?? "",
      imageUrl: row.hotelCoverImage ?? "",
      price: row.finalPrice ?? null,
      badge,
      badgeHasStar: badge !== null,
    };
  });
}

export async function getHolidayPackages(signal?: AbortSignal): Promise<Listing[]> {
  if (env.usesSampleData) return samplePackages;
  const { packages } = await api<{ packages?: PackageRow[] }>(
    `/customer/packages/recommendations?limit=${LIMIT}`,
    { signal },
  );
  return (packages ?? []).flatMap((row) => {
    if (row.packageId == null || !row.packageName) return [];
    const nights = row.duration?.nights;
    return {
      key: `package:${row.packageId}`,
      kind: "package",
      title: row.packageName,
      place: row.destination ?? "",
      imageUrl: row.coverImageUrl ?? "",
      price: row.fromPrice ?? null,
      badge: nights ? `${nights} ${nights === 1 ? "night" : "nights"}` : null,
      badgeHasStar: false,
    };
  });
}
