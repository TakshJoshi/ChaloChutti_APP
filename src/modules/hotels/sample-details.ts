import { Image, type ImageRequireSource } from "react-native";

import type { HotelDetails, ReviewsPage, ReviewSummary, Room } from "./hotel-details";
import { sampleHotels } from "./sample-results";

// The Figma design's sample hotel page. Shown only in UAT builds, and only until
// UAT has a real API URL (config/env.ts).
const uri = (photo: ImageRequireSource) => Image.resolveAssetSource(photo)?.uri ?? "";

const ARK = "sample-Pax Hotel ARK Dalhousie";

const room = (name: string, size: number, price: number, originalPrice: number | null, photo: string): Room => ({
  id: name,
  name,
  description: "",
  images: [photo],
  facts: [`${size} sq ft`, "Double bed", "Valley view"],
  amenities: ["Private bathroom", "Smart TV", "Kettle", "Tea and coffee maker", "Iron", "Hot and cold water"],
  plans: [
    {
      id: `${name}-breakfast`,
      name: "Breakfast included",
      inclusions: ["Breakfast", "Wi-Fi"],
      price,
      originalPrice,
      taxes: Math.round(price * 0.05),
      total: null,
      rooms: 1,
    },
  ],
});

export function sampleDetails(hotelId: string): HotelDetails {
  const hotel = sampleHotels.find(({ id }) => id === hotelId);
  if (!hotel) throw new Error("This hotel is no longer available.");
  const ark = hotelId === ARK;
  return {
    id: hotel.id,
    name: hotel.name,
    description: hotel.landmark || `Sample hotel in ${hotel.city}.`,
    stars: hotel.stars,
    city: hotel.city,
    address: [hotel.area, hotel.city].filter(Boolean).join(", "),
    images: hotel.imageUrl ? [hotel.imageUrl] : [],
    amenities: ark
      ? ["Air conditioning", "Daily housekeeping", "Elevator", "24-hour front desk", "Heating", "Hot & cold water", "Electric kettle", "CCTV"]
      : [],
    checkInTime: "2:00 PM",
    checkOutTime: "10:00 AM",
    policies: ark
      ? [
          { title: "Cancellation", lines: ["Cancellation depends on the booking terms."] },
          { title: "Guests", lines: ["Unmarried couples, male-only groups and guests under 18 are allowed."] },
          { title: "Accepted ID", lines: ["Aadhaar, passport, driving licence, voter ID or PAN card."] },
        ]
      : [],
    rooms: ark
      ? [
          room("Deluxe Room with Valley View", 180, 2700, 3000, uri(require("../../../assets/images/samples/ark-room-0.webp"))),
          room("Super Deluxe Room with Valley View", 200, 3200, null, uri(require("../../../assets/images/samples/ark-room-1.webp"))),
        ]
      : [],
  };
}

export function sampleReviews(hotelId: string): { summary: ReviewSummary | null; page: ReviewsPage } {
  if (hotelId !== ARK) return { summary: null, page: { reviews: [], total: 0, nextPage: null } };
  return {
    summary: { rating: 5, label: "Excellent", count: 1 },
    page: {
      total: 1,
      nextPage: null,
      reviews: [
        {
          id: "sample",
          rating: 5,
          name: "Rahul S.",
          title: "",
          text: "Overall good",
          about: "Family · Deluxe Room with Valley View",
          reply: "",
        },
      ],
    },
  };
}
