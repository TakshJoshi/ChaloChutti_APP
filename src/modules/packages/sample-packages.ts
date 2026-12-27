import { samplePackages } from "@/modules/home/sample-listings";
import { count, type Travellers } from "@/modules/search/travellers";

import type { PackageDetails, TripDay, TripItem } from "./package-details";
import type { PackageQuery, PackageResult, PackageResultsPage } from "./package-results";

// The Figma design's sample trips. Shown only in UAT builds, and only until UAT
// has a real API URL (config/env.ts).
const item = (kind: TripItem["kind"], title: string, facts: string, text = ""): TripItem => ({
  key: `${kind}:${title}`,
  kind,
  title,
  facts,
  text,
  imageUrl: "",
});
const car = (title: string) => item("transfer", title, "Hatchback · 4 seats · 1 bag");
const day = (number: number, city: string, text: string, ...items: TripItem[]): TripDay => ({ number, city, text, items });

const trips: Record<string, { places: string[]; days: TripDay[] }> = {
  "Amritsar – Dalhousie": {
    places: ["Amritsar (2N)", "Dalhousie (2N)"],
    days: [
      day(1, "Amritsar", "Arrival and the Golden Temple.", car("Chandigarh to Amritsar"), item("hotel", "Hotel Sawera Grand", "2 nights · Deluxe Room · Room only"), item("activity", "Golden Temple", "4 hours", "Visit Sri Harmandir Sahib.")),
      day(2, "Amritsar", "Heritage and local sightseeing.", car("Amritsar local transfer"), item("activity", "Attari–Wagah Border", "8 hours", "Heritage sightseeing and the border ceremony.")),
      day(3, "Dalhousie", "Into the hills.", car("Amritsar to Dalhousie"), item("hotel", "Pax Hotel ARK Dalhousie", "2 nights · Deluxe Room with Valley View · Breakfast included")),
      day(4, "Dalhousie", "Lakes and forests.", car("Dalhousie local transfer"), item("activity", "Khajjiar Lake & Kalatop", "6 hours", "Explore the lake and the deodar forests.")),
      day(5, "Chandigarh", "Departure.", car("Dalhousie to Chandigarh airport")),
    ],
  },
  "Mussoorie–Dehradun Delight": {
    places: ["Mussoorie (1N)", "Dehradun (1N)"],
    days: [day(1, "Dehradun", "Arrival in Dehradun."), day(2, "Mussoorie", "A day in the hills.", item("activity", "Mall Road", "", "Shops, cafés and hill views.")), day(3, "Dehradun", "Return.")],
  },
  "Clouds and Cascades": {
    places: ["Shillong (1N)"],
    days: [day(1, "Shillong", "Arrival and local sights."), day(2, "Shillong", "Waterfalls and departure.", item("activity", "Elephant Falls", ""))],
  },
  "Himalayan Bliss": {
    places: ["Dalhousie (4N)"],
    days: [day(1, "Dalhousie", "Arrival in the hills."), day(2, "Dalhousie", "Gandhi Chowk and Mall Road."), day(3, "Khajjiar", "A day by the lake."), day(4, "Dalhousie", "Forest trails."), day(5, "Chandigarh", "Return.")],
  },
};

const results = (adults: number): PackageResult[] =>
  samplePackages.map(({ key, title, imageUrl, price }) => {
    const { places, days } = trips[title];
    return {
      id: key.replace(/^package:/, ""),
      name: title,
      imageUrl,
      nights: days.length - 1,
      days: days.length,
      places,
      includes: [],
      activities: days.flatMap(({ items }) => items.filter(({ kind }) => kind === "activity").map((entry) => entry.title)),
      perAdult: price ?? 0,
      total: (price ?? 0) * adults,
    };
  });

export function searchSamplePackages({ search, filters, sort }: PackageQuery): PackageResultsPage {
  const { budget, duration } = filters;
  const inside = (value: number, range: { min: number | null; max: number | null } | null) =>
    !range || (value >= (range.min ?? 0) && value <= (range.max ?? Infinity));
  const by = sort.startsWith("PRICE") ? "total" : "nights";
  const direction = sort.endsWith("LOW_TO_HIGH") ? 1 : -1;
  const packages = results(search.travellers.adults)
    .filter(({ places }) => !search.to || places.some((place) => place.startsWith(search.to!.name)))
    .filter(({ total, nights }) => inside(total, budget) && inside(nights, duration))
    .sort((a, b) => (a[by] - b[by]) * direction);
  return { packages, total: packages.length, nextPage: null };
}

export function samplePackageDetails(packageId: string, { adults }: Travellers): PackageDetails {
  const found = results(adults).find(({ id }) => id === packageId);
  if (!found) throw new Error("This package is no longer available.");
  const { name, imageUrl, nights, days, places, total } = found;
  const itinerary = trips[name].days;
  const counts = (["hotel", "transfer", "activity"] as const).map((kind) =>
    itinerary.reduce((sum, { items }) => sum + items.filter((entry) => entry.kind === kind).length, 0),
  );
  return {
    id: packageId,
    name,
    images: imageUrl ? [imageUrl] : [],
    nights,
    days,
    places,
    counts: ["Hotels", "Transfers", "Activities"].map((label, index) => ({ label, value: counts[index] })).filter(({ value }) => value),
    itinerary,
    policies: [{ title: "Sample trip", lines: [`${count(days, "day")} from the design. Prices are examples.`] }],
    total,
    daysWithoutHotel: [],
    parts: { hotels: [], transfers: [], activities: [] },
  };
}
