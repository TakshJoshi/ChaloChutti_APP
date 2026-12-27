import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { propertyTypes, type HotelResult } from "../hotel-results";

export function HotelCard({ hotel, onPress }: { hotel: HotelResult; onPress: () => void }) {
  const { name, city, area, landmark, stars, rating, imageUrl, price, originalPrice, taxes, rooms } = hotel;
  const type = propertyTypes.find(({ value }) => value === hotel.type)?.label;
  const place = [area, city].filter(Boolean).join(", ");
  return (
    <View style={styles.card}>
      <View style={styles.photo}>
        {/* Sits behind the photo, so it shows when there is none. */}
        <Icon name="pin" size={24} color="#ffffff" />
        {imageUrl ? <Photo uri={imageUrl} style={styles.image} /> : null}
        {rating ? (
          <View style={styles.rating} accessible accessibilityLabel={`Guest rating ${rating.toFixed(1)} out of 5`}>
            <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.details}>
        <Text style={styles.name}>{name}</Text>
        {stars || type ? (
          <View
            style={styles.stars}
            accessible
            accessibilityLabel={[stars ? `${stars} star` : "", type].filter(Boolean).join(" ")}
          >
            {Array.from({ length: stars }, (_, index) => (
              <Icon key={index} name="star" size={14} color="#925200" filled />
            ))}
            {type ? <Text style={styles.type}>{stars ? `· ${type}` : type}</Text> : null}
          </View>
        ) : null}
        <Text style={styles.place}>{landmark ? `${place} · ${landmark}` : place}</Text>
        <View style={styles.footer}>
          <View style={styles.prices}>
            <Text style={styles.small}>
              {originalPrice ? <Text style={styles.original}>{formatPrice(originalPrice)}</Text> : null}
              {originalPrice ? " " : null}
              <Text style={styles.price}>{formatPrice(price)}</Text> / night
            </Text>
            {rooms > 1 ? <Text style={styles.small}>for {rooms} rooms</Text> : null}
            <Text style={styles.small}>+ {formatPrice(taxes)} taxes & fees</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`View details for ${name}`}
          >
            <Text style={styles.buttonText}>View Details</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  photo: { height: 160, alignItems: "center", justifyContent: "center", backgroundColor: "#17466b" },
  image: { position: "absolute", width: "100%", height: "100%" },
  rating: {
    position: "absolute",
    top: 12,
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#123f70",
  },
  ratingText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
  details: { padding: 16 },
  name: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 23, color: colors.text },
  stars: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 4 },
  type: { marginLeft: 3, fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
  place: { marginTop: 8, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: "#334155" },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  prices: { flexShrink: 1 },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  original: { textDecorationLine: "line-through" },
  price: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28, color: colors.text },
  button: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.action,
  },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
});
