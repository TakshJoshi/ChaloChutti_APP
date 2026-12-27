import { Image, type ImageRequireSource } from "react-native";

import type { HotelQuery, HotelResult, HotelResultsPage, HotelSort } from "./hotel-results";

// The Figma design's sample hotels. Shown only in UAT builds, and only until
// UAT has a real API URL (config/env.ts).
const sample = (
  hotel: Pick<HotelResult, "name" | "city" | "price" | "stars"> & Partial<HotelResult>,
  photo?: ImageRequireSource,
): HotelResult => ({
  id: `sample-${hotel.name}`,
  area: "",
  landmark: "",
  type: "HOTEL",
  rating: null,
  originalPrice: null,
  taxes: Math.round(hotel.price * 0.05),
  rooms: 1,
  imageUrl: photo ? (Image.resolveAssetSource(photo)?.uri ?? "") : "",
  ...hotel,
});

export const sampleHotels: HotelResult[] = [
  sample(
    {
      name: "Pax Hotel ARK Dalhousie",
      city: "Dalhousie",
      area: "Moti Tiba",
      landmark: "300 meters from Gandhi Chowk",
      price: 2700,
      originalPrice: 3000,
      stars: 3,
      rating: 5,
    },
    require("../../../assets/images/samples/hotel0.webp"),
  ),
  sample(
    { name: "Pax Rock Villa", city: "Dalhousie", area: "BaniKhet", price: 5000, stars: 3 },
    require("../../../assets/images/samples/trip0.webp"),
  ),
  sample({ name: "Hotel Kayanat", city: "Dalhousie", area: "Moti Tiba", price: 4200, stars: 3 }),
  sample(
    { name: "Hotel Sushil", city: "Dehradun", price: 924, stars: 3, rating: 4.3 },
    require("../../../assets/images/samples/hotel1.webp"),
  ),
  sample(
    { name: "Hotel Shillong", city: "Shillong", price: 10620, stars: 4, rating: 4 },
    require("../../../assets/images/samples/hotel2.webp"),
  ),
  sample(
    { name: "Shine Shillong", city: "Shillong", price: 11800, stars: 4, rating: 4, type: "RESORT" },
    require("../../../assets/images/samples/hotel3.webp"),
  ),
];

const compare: Record<HotelSort, (a: HotelResult, b: HotelResult) => number> = {
  POPULARITY: () => 0,
  PRICE_ASC: (a, b) => a.price - b.price,
  PRICE_DESC: (a, b) => b.price - a.price,
  RATING_DESC: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  PRICE_ASC_RATING_DESC: (a, b) => (b.rating ?? 0) / b.price - (a.rating ?? 0) / a.price,
};

export function searchSampleHotels({ search, filters, sort }: HotelQuery): HotelResultsPage {
  const { price, type, stars } = filters;
  const hotels = sampleHotels
    .filter((hotel) => hotel.city === search.place.name)
    .filter((hotel) => !price || (hotel.price >= price.min && hotel.price <= (price.max ?? Infinity)))
    .filter((hotel) => !type || hotel.type === type)
    .filter((hotel) => !stars.length || stars.includes(hotel.stars))
    .sort(compare[sort ?? "POPULARITY"]);
  return { hotels, total: hotels.length, nextPage: null };
}
