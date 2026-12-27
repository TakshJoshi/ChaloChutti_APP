import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { formatPrice } from "@/lib/format-price";
import type { Listing } from "@/modules/home/listings";
import { toggleSaved, useSavedListings } from "@/modules/saved/saved-listings";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

export function ListingCard({ listing, width }: { listing: Listing; width?: number }) {
  const { key, kind, title, place, imageUrl, price, badge, badgeHasStar } = listing;
  const isSaved = useSavedListings().some((item) => item.key === key);

  // Package details don't exist yet, so open the results for its place.
  const onPress = () =>
    kind === "hotel"
      ? router.push({
          pathname: "/hotel-details",
          params: { hotelId: key.replace(/^hotel:/, ""), name: title, type: "CITY", value: place },
        })
      : router.push({ pathname: "/packages", params: { to: place } });

  return (
    <View style={[styles.card, { width }]}>
      <Pressable
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${place}`}
      >
        <View style={styles.photo}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" resizeMethod="resize" />
          ) : null}
          {badge ? (
            <View style={styles.badge}>
              {badgeHasStar ? <Icon name="star" size={12} color="#a95800" filled /> : null}
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.details}>
          <View style={styles.place}>
            <Icon name="pin" size={15} color={colors.accent} />
            <Text style={styles.placeText} numberOfLines={1}>
              {place}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <View style={styles.footer}>
            <Text style={styles.price} numberOfLines={1}>
              {price === null ? "See prices" : formatPrice(price)}
              {price === null ? null : <Text style={styles.unit}> /{kind === "hotel" ? "night" : "adult"}</Text>}
            </Text>
            <View style={styles.arrow}>
              <Icon name="arrow" size={17} color={colors.accent} />
            </View>
          </View>
        </View>
      </Pressable>
      <Pressable
        style={styles.heart}
        onPress={() => toggleSaved(listing)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${isSaved ? "Remove" : "Save"} ${title}`}
        accessibilityState={{ selected: isSaved }}
      >
        <Icon name="heart" size={18} color={isSaved ? colors.action : colors.text} filled={isSaved} />
      </Pressable>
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
  content: { flexGrow: 1 },
  pressed: { opacity: 0.85 },
  photo: { height: 132, backgroundColor: colors.border },
  image: { width: "100%", height: "100%" },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: "#ffffff",
  },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 12, color: colors.text },
  heart: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "#ffffff",
  },
  details: { flexGrow: 1, padding: 14 },
  place: { flexDirection: "row", alignItems: "center", gap: 4 },
  placeText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.accent },
  title: { marginTop: 4, marginBottom: 8, fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 24, color: colors.text },
  footer: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  price: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  unit: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  arrow: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
  },
});
