import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import type { PackageResult } from "../package-results";

type PackageCardProps = { trip: PackageResult; travellers: string; onPress: () => void };

export function PackageCard({ trip, travellers, onPress }: PackageCardProps) {
  const { name, imageUrl, nights, days, places, includes, activities, total, perAdult } = trip;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View details for ${name}`}
    >
      <View style={styles.photo}>
        {/* Sits behind the photo, so it shows when there is none. */}
        <Icon name="bag" size={24} color="#ffffff" />
        {imageUrl ? <Photo uri={imageUrl} style={styles.image} /> : null}
        <Text style={styles.length}>
          {nights}N / {days}D
        </Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.name}>{name}</Text>
        {places.length ? <Text style={styles.places}>{places.join(" → ")}</Text> : null}
        {includes.length ? <Text style={styles.small}>{includes.join(" · ")}</Text> : null}
        {activities.map((activity) => (
          <View key={activity} style={styles.activity}>
            <Icon name="check" size={15} color="#065f46" />
            <Text style={styles.activityText} numberOfLines={1}>
              {activity}
            </Text>
          </View>
        ))}
        <View style={styles.footer}>
          <View style={styles.prices}>
            <Text style={styles.small}>
              <Text style={styles.price}>{formatPrice(perAdult)}</Text> / adult
            </Text>
            <Text style={styles.small}>
              {formatPrice(total)} total for {travellers}
            </Text>
          </View>
          <View style={styles.button}>
            <Text style={styles.buttonText}>View Details</Text>
          </View>
        </View>
      </View>
    </Pressable>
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
  pressed: { opacity: 0.85 },
  photo: { height: 170, alignItems: "center", justifyContent: "center", backgroundColor: "#17466b" },
  image: { position: "absolute", width: "100%", height: "100%" },
  length: {
    position: "absolute",
    top: 12,
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#123f70",
    fontFamily: fonts.extrabold,
    fontSize: 14,
    color: "#ffffff",
  },
  details: { gap: 6, padding: 16 },
  name: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, color: colors.text },
  places: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.navy },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  activity: { flexDirection: "row", alignItems: "center", gap: 6 },
  activityText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.text },
  footer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  prices: { flexShrink: 1 },
  price: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28, color: colors.text },
  button: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.action,
  },
  buttonText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
});
