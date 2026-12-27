import { addDays, latest, parseIsoDay, startOfToday, toIsoDay } from "./dates";
import { popularPlaces, type Place } from "./places";
import { defaultTravellers, travellerLimits, travellerParams, withinLimits, type Travellers } from "./travellers";

export type HotelSearch = {
  place: Place;
  checkIn: Date;
  checkOut: Date;
  travellers: Travellers;
};

export type HotelSearchParams = {
  type?: string;
  value?: string;
  hotelId?: string;
  checkIn?: string;
  checkOut?: string;
  rooms?: string;
  adults?: string;
  children?: string;
  childAges?: string;
};

/** Never in the past, and always at least one night. */
export function validStay(checkIn: Date | null, checkOut: Date | null) {
  const start = latest(checkIn ?? startOfToday(), startOfToday());
  const nextDay = addDays(start, 1);
  return { checkIn: start, checkOut: latest(checkOut ?? nextDay, nextDay) };
}

export function defaultHotelSearch(): HotelSearch {
  return { place: popularPlaces.dalhousie, ...validStay(null, null), travellers: defaultTravellers };
}

export function hotelSearchParams({ place, checkIn, checkOut, travellers }: HotelSearch) {
  return {
    type: place.type,
    value: place.name,
    // Always present, so editing a search also clears the previous hotel.
    hotelId: place.type === "HOTEL" ? (place.id ?? undefined) : undefined,
    checkIn: toIsoDay(checkIn),
    checkOut: toIsoDay(checkOut),
    ...travellerParams(travellers),
  };
}

/** Fills any gaps with tonight for two adults. Null when no place was given. */
export function readHotelSearch(params: HotelSearchParams): HotelSearch | null {
  const name = params.value?.trim();
  if (!name) return null;
  const hotelId = params.type === "HOTEL" ? params.hotelId : undefined;
  const place: Place = hotelId
    ? { type: "HOTEL", id: hotelId, name }
    : { type: params.type === "LOCATION" ? "LOCATION" : "CITY", id: null, name };

  const ages = params.childAges ? params.childAges.split(",").map(Number) : [];
  const travellers = withinLimits(
    {
      rooms: Number(params.rooms) || defaultTravellers.rooms,
      adults: Number(params.adults) || defaultTravellers.adults,
      childAges: ages.filter((age) => Number.isInteger(age) && age >= 0 && age <= 17),
    },
    travellerLimits.hotels,
  );
  return { place, ...validStay(parseIsoDay(params.checkIn), parseIsoDay(params.checkOut)), travellers };
}
