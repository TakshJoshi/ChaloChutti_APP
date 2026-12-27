import { Image, type ImageRequireSource } from "react-native";

import type { Listing } from "./listings";

// The Figma design's sample content. Shown only in UAT builds, and only until
// UAT has a real API URL (config/env.ts). Delete it and assets/images/samples then.
const sample = (
  kind: Listing["kind"],
  title: string,
  place: string,
  price: number,
  badge: string,
  photo: ImageRequireSource,
): Listing => ({
  key: `${kind}:sample-${title}`,
  kind,
  title,
  place,
  price,
  badge,
  badgeHasStar: kind === "hotel",
  imageUrl: Image.resolveAssetSource(photo)?.uri ?? "",
});

export const sampleHotels: Listing[] = [
  sample("hotel", "Pax Hotel ARK Dalhousie", "Dalhousie", 1890, "5.0", require("../../../assets/images/samples/hotel0.webp")),
  sample("hotel", "Hotel Sushil", "Dehradun", 924, "4.3", require("../../../assets/images/samples/hotel1.webp")),
  sample("hotel", "Hotel Shillong", "Shillong", 10620, "4.0", require("../../../assets/images/samples/hotel2.webp")),
  sample("hotel", "Shine Shillong", "Shillong", 11800, "4.0", require("../../../assets/images/samples/hotel3.webp")),
];

export const samplePackages: Listing[] = [
  sample("package", "Amritsar – Dalhousie", "Chandigarh", 20039, "4 nights", require("../../../assets/images/samples/trip0.webp")),
  sample("package", "Mussoorie–Dehradun Delight", "Dehradun", 8635, "2 nights", require("../../../assets/images/samples/trip1.webp")),
  sample("package", "Clouds and Cascades", "Shillong", 12149, "1 night", require("../../../assets/images/samples/trip2.webp")),
  sample("package", "Himalayan Bliss", "Chandigarh", 16955, "4 nights", require("../../../assets/images/samples/trip3.webp")),
];
