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

const suggestions: Record<PlaceSource, { path: string; types: string[] }> = {
  hotels: { path: "/customer/hotels/search/suggest", types: ["CITY", "LOCATION", "HOTEL"] },
  // States are suggested too, but searches read their IDs as city IDs and find the wrong place.
  packages: { path: "/customer/packages/search/suggest-cities", types: ["CITY"] },
};

export async function suggestPlaces(source: PlaceSource, query: string, signal?: AbortSignal): Promise<Place[]> {
  const { path, types } = suggestions[source];
  const answer = await api<Place[] | { suggestions?: Place[] } | null>(`${path}?q=${encodeURIComponent(query)}`, {
    signal,
  });
  const places = Array.isArray(answer) ? answer : (answer?.suggestions ?? []);
  return places.filter(({ type }) => types.includes(type));
}
