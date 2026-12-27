import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import type { RatePlan, Room } from "../hotel-details";

type RoomCardProps = {
  room: Room;
  nights: number;
  bestValue: boolean;
  onOpenPhotos: () => void;
  onReserve: (plan: RatePlan) => void;
};

export function RoomCard({ room, nights, bestValue, onOpenPhotos, onReserve }: RoomCardProps) {
  const [expanded, setExpanded] = useState(false);
  const { name, description, images, facts, amenities, plans } = room;
  return (
    <View style={styles.card}>
      {images.length ? (
        <Pressable onPress={onOpenPhotos} accessibilityRole="button" accessibilityLabel={`Photos of ${name}`}>
          <Photo uri={images[0]} style={styles.photo} />
          {images.length > 1 ? <Text style={styles.photoCount}>{images.length} photos</Text> : null}
        </Pressable>
      ) : null}
      <View style={styles.body}>
        {bestValue ? <Text style={styles.best}>BEST VALUE</Text> : null}
        <Text style={styles.name} accessibilityRole="header">
          {name}
        </Text>
        {facts.length ? <Text style={styles.text}>{facts.join(" · ")}</Text> : null}
        {amenities.length || description ? (
          <>
            <Pressable
              style={styles.toggle}
              onPress={() => setExpanded(!expanded)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`Room details for ${name}`}
            >
              <Text style={styles.toggleText}>{expanded ? "Hide room details" : "Room details"}</Text>
            </Pressable>
            {expanded ? (
              <View style={styles.more}>
                {description ? <Text style={styles.text}>{description}</Text> : null}
                {amenities.length ? <Text style={styles.text}>{amenities.join(", ")}</Text> : null}
              </View>
            ) : null}
          </>
        ) : null}
        {plans.map((plan) => (
          <Plan key={plan.id} plan={plan} nights={nights} roomName={name} onReserve={() => onReserve(plan)} />
        ))}
      </View>
    </View>
  );
}

type PlanProps = { plan: RatePlan; nights: number; roomName: string; onReserve: () => void };

function Plan({ plan, nights, roomName, onReserve }: PlanProps) {
  return (
    <View style={styles.plan}>
      <Text style={styles.planName}>{plan.name}</Text>
      {plan.inclusions.map((item) => (
        <View key={item} style={styles.inclusion}>
          <Icon name="check" size={15} color="#065f46" />
          <Text style={styles.inclusionText}>{item}</Text>
        </View>
      ))}
      <View style={styles.footer}>
        <View style={styles.prices}>
          <Text style={styles.text}>
            {plan.originalPrice ? <Text style={styles.original}>{formatPrice(plan.originalPrice)}</Text> : null}
            {plan.originalPrice ? " " : null}
            <Text style={styles.price}>{formatPrice(plan.price)}</Text> / night
          </Text>
          {plan.rooms > 1 ? <Text style={styles.text}>for {plan.rooms} rooms</Text> : null}
          <Text style={styles.text}>+ {formatPrice(plan.taxes)} taxes & fees</Text>
          {plan.total ? (
            <Text style={styles.total}>
              {formatPrice(plan.total)} total for {count(nights, "night")}
            </Text>
          ) : null}
        </View>
        <Pressable
          style={({ pressed }) => [styles.reserve, pressed && styles.pressed]}
          onPress={onReserve}
          accessibilityRole="button"
          accessibilityLabel={`Reserve ${roomName}, ${plan.name}`}
        >
          <Text style={styles.reserveText}>Reserve</Text>
        </Pressable>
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
  photo: { width: "100%", height: 176 },
  photoCount: {
    position: "absolute",
    right: 12,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.65)",
    fontFamily: fonts.bold,
    fontSize: 12,
    color: "#ffffff",
  },
  body: { padding: 16 },
  best: {
    alignSelf: "flex-start",
    marginBottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#eff6ff",
    fontFamily: fonts.extrabold,
    fontSize: 12,
    color: colors.navy,
  },
  name: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  toggle: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  toggleText: { fontFamily: fonts.bold, fontSize: 14, color: colors.navy },
  more: { gap: 8, paddingBottom: 12 },
  plan: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  planName: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
  inclusion: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  inclusionText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: "#065f46" },
  footer: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: 8 },
  prices: { flex: 1 },
  original: { textDecorationLine: "line-through" },
  price: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28, color: colors.text },
  total: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
  reserve: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: colors.action,
  },
  pressed: { opacity: 0.8 },
  reserveText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
});
