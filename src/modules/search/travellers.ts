export type Travellers = {
  rooms: number;
  adults: number;
  /** One entry per child; null until an age is picked. */
  childAges: (number | null)[];
};

export const defaultTravellers: Travellers = { rooms: 1, adults: 2, childAges: [] };

type Limits = { rooms: number; adults: (rooms: number) => number; children: (rooms: number) => number };

// Same limits as the web panel. Packages allow 3 adults and 1 child per room.
export const travellerLimits: Record<"hotels" | "packages", Limits> = {
  hotels: { rooms: 10, adults: () => 20, children: () => 10 },
  packages: { rooms: 5, adults: (rooms) => rooms * 3, children: (rooms) => rooms },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keeps every count within the limits, with at least one adult per room. */
export function withinLimits(value: Travellers, limits: Limits): Travellers {
  const rooms = clamp(value.rooms, 1, limits.rooms);
  return {
    rooms,
    adults: clamp(value.adults, rooms, limits.adults(rooms)),
    childAges: value.childAges.slice(0, limits.children(rooms)),
  };
}

export const count = (value: number, noun: string, plural = `${noun}s`) => `${value} ${value === 1 ? noun : plural}`;

export function describeTravellers({ rooms, adults, childAges }: Travellers): string {
  return `${count(rooms, "room")}, ${count(adults + childAges.length, "guest")}`;
}

/** Route parameters shared by the hotel and package results. */
export function travellerParams({ rooms, adults, childAges }: Travellers) {
  return {
    rooms: String(rooms),
    adults: String(adults),
    children: String(childAges.length),
    // Always present, so editing a search also clears the previous ages.
    childAges: childAges.length ? childAges.join(",") : undefined,
  };
}

type TravellerParams = { rooms?: string; adults?: string; childAges?: string };

/** Reads route parameters back, with two adults in one room for anything missing. */
export function readTravellers({ rooms, adults, childAges }: TravellerParams, limits: Limits): Travellers {
  const ages = childAges ? childAges.split(",").map(Number) : [];
  return withinLimits(
    {
      rooms: Number(rooms) || defaultTravellers.rooms,
      adults: Number(adults) || defaultTravellers.adults,
      childAges: ages.filter((age) => Number.isInteger(age) && age >= 0 && age <= 17),
    },
    limits,
  );
}
