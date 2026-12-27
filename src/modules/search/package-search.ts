import { addDays, latest, parseIsoDay, startOfToday, toIsoDay } from "./dates";
import { popularPlaces, type Place } from "./places";
import { defaultTravellers, readTravellers, travellerLimits, travellerParams, type Travellers } from "./travellers";

export type PackageSearch = {
  from: Place;
  /** Null lists packages everywhere. */
  to: Place | null;
  date: Date;
  travellers: Travellers;
};

export type PackageSearchParams = {
  from?: string;
  fromCityId?: string;
  to?: string;
  toCityId?: string;
  date?: string;
  rooms?: string;
  adults?: string;
  children?: string;
  childAges?: string;
};

// Same rule as the web panel: packages need three days' notice.
const NOTICE_DAYS = 3;
export const earliestDeparture = () => addDays(startOfToday(), NOTICE_DAYS);

export const defaultPackageSearch = (): PackageSearch => ({
  from: popularPlaces.chandigarh,
  to: popularPlaces.dalhousie,
  date: earliestDeparture(),
  travellers: defaultTravellers,
});

export function packageSearchParams({ from, to, date, travellers }: PackageSearch) {
  return {
    from: from.name,
    fromCityId: from.id ?? undefined,
    to: to?.name,
    toCityId: to?.id ?? undefined,
    date: toIsoDay(date),
    ...travellerParams(travellers),
  };
}

export function readPackageSearch(params: PackageSearchParams): PackageSearch {
  const place = (name?: string, id?: string): Place | null => (name && id ? { type: "CITY", id, name } : null);
  return {
    from: place(params.from, params.fromCityId) ?? popularPlaces.chandigarh,
    to: place(params.to, params.toCityId),
    date: latest(parseIsoDay(params.date) ?? earliestDeparture(), earliestDeparture()),
    travellers: readTravellers(params, travellerLimits.packages),
  };
}
