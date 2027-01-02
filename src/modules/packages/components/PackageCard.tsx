import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import type { PackageResult } from "../package-results";

type PackageCardProps = { trip: PackageResult; travellers: string; onPress: () => void };

export function PackageCard({ trip, travellers, onPress }: PackageCardProps) {
  const { name, imageUrl, nights, days, stops, includes, activities, total, perAdult } = trip;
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
      </View>
      <View style={styles.details}>
        <View style={styles.top}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.length}>
            {nights}N/{days}D
          </Text>
        </View>
        {stops.length ? (
          <Text style={styles.small}>
            {stops.map((stop) => `•  ${stop.nights ? `${stop.nights}N ` : ""}${stop.name}`).join("   ")}
          </Text>
        ) : null}
        {includes.length ? (
          <View style={styles.includes}>
            {includes.map((item) => (
              <Text key={item} style={styles.small}>
                •  {item}
              </Text>
            ))}
          </View>
        ) : null}
        {activities.map((activity) => (
          <View key={activity} style={styles.activity}>
            <Icon name="check" size={15} color="#0f766e" />
            <Text style={styles.activityText} numberOfLines={1}>
              {activity}
            </Text>
          </View>
        ))}
        <View style={styles.priceBox}>
          <Text style={[styles.small, styles.flex]}>With taxes, for {travellers}</Text>
          <View style={styles.prices}>
            <Text style={styles.small}>
              <Text style={styles.price}>{formatPrice(perAdult)}</Text> / adult
            </Text>
            <Text style={styles.small}>Total {formatPrice(total)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.85 },
  photo: { height: 190, alignItems: "center", justifyContent: "center", backgroundColor: "#17466b" },
  image: { position: "absolute", width: "100%", height: "100%" },
  details: { gap: 8, padding: 16 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  name: { flex: 1, fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, color: colors.text },
  length: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: colors.navy,
    borderRadius: 7,
    fontFamily: fonts.extrabold,
    fontSize: 13,
    color: colors.navy,
  },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.muted },
  includes: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 2,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  activity: { flexDirection: "row", alignItems: "center", gap: 7 },
  activityText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: "#0f766e" },
  priceBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.canvas,
  },
  prices: { alignItems: "flex-end" },
  price: { fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 28, color: colors.text },
});
