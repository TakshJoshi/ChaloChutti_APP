import { env } from "@/config/env";
import { api } from "@/lib/http/api";

export type Place = {
  type: "CITY" | "LOCATION" | "HOTEL";
  /** Hotel ID, or the city ID that package search needs. */
  id: string | null;
  name: string;
};

export type PlaceSource = "hotels" | "packages";

// The cities in the Figma design, with the backend's city IDs.
export const popularPlaces = {
  dalhousie: { type: "CITY", id: "9", name: "Dalhousie" },
  dehradun: { type: "CITY", id: "39", name: "Dehradun" },
  shillong: { type: "CITY", id: "5", name: "Shillong" },
  newDelhi: { type: "CITY", id: "1", name: "New Delhi" },
  bengaluru: { type: "CITY", id: "21", name: "Bengaluru" },
  jaipur: { type: "CITY", id: "2", name: "Jaipur" },
  chandigarh: { type: "CITY", id: "25", name: "Chandigarh" },
  mussoorie: { type: "CITY", id: "38", name: "Mussoorie" },
} satisfies Record<string, Place>;

const suggestPaths: Record<PlaceSource, string> = {
  hotels: "/customer/hotels/search/suggest",
  packages: "/customer/packages/search/suggest-cities",
};

export async function suggestPlaces(
  source: PlaceSource,
  query: string,
  signal?: AbortSignal,
): Promise<Place[]> {
  if (env.usesSampleData) {
    const text = query.toLowerCase();
    return Object.values(popularPlaces).filter((place) => place.name.toLowerCase().includes(text));
  }
  const { suggestions } = await api<{ suggestions?: Place[] }>(
    `${suggestPaths[source]}?q=${encodeURIComponent(query)}`,
    { signal },
  );
  return suggestions ?? [];
}
